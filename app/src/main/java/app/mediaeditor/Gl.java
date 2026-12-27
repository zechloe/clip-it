package app.mediaeditor;

import android.graphics.Bitmap;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLUtils;
import android.view.Surface;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

/** Draws pictures into the video encoder's surface. All positions are in pixels from the top left. */
final class Gl {
    private final EGLDisplay display;
    private final EGLContext context;
    private final EGLSurface surface;
    final int w, h;
    private final int plain, external;
    private final FloatBuffer pos = buffer(), uv = buffer();
    static final float[] IDENTITY = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1};

    private static FloatBuffer buffer() {
        return ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer();
    }

    Gl(Surface target, int w, int h) throws IOException {
        this.w = w;
        this.h = h;
        display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] v = new int[2];
        if (!EGL14.eglInitialize(display, v, 0, v, 1)) throw new IOException("graphics");
        int[] attr = {EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
                0x3142 /* recordable */, 1, EGL14.EGL_NONE};
        EGLConfig[] cfg = new EGLConfig[1];
        int[] n = new int[1];
        if (!EGL14.eglChooseConfig(display, attr, 0, cfg, 0, 1, n, 0) || n[0] == 0) throw new IOException("graphics setup");
        context = EGL14.eglCreateContext(display, cfg[0], EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0);
        surface = EGL14.eglCreateWindowSurface(display, cfg[0], target, new int[]{EGL14.EGL_NONE}, 0);
        if (surface == null || surface == EGL14.EGL_NO_SURFACE || !EGL14.eglMakeCurrent(display, surface, surface, context))
            throw new IOException("graphics surface");
        plain = program("sampler2D", "");
        external = program("samplerExternalOES", "#extension GL_OES_EGL_image_external : require\n");
    }

    private static int shader(int type, String src) throws IOException {
        int s = GLES20.glCreateShader(type);
        GLES20.glShaderSource(s, src);
        GLES20.glCompileShader(s);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new IOException("shader: " + GLES20.glGetShaderInfoLog(s));
        return s;
    }

    private static int program(String sampler, String ext) throws IOException {
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, shader(GLES20.GL_VERTEX_SHADER,
                "attribute vec2 p; attribute vec2 t; uniform mat4 m; varying vec2 v; void main(){ gl_Position=vec4(p,0.0,1.0); v=(m*vec4(t,0.0,1.0)).xy; }"));
        GLES20.glAttachShader(p, shader(GLES20.GL_FRAGMENT_SHADER,
                ext + "precision mediump float; uniform " + sampler + " s; uniform float a; varying vec2 v; void main(){ gl_FragColor=texture2D(s,v)*a; }"));
        GLES20.glLinkProgram(p);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new IOException("program");
        return p;
    }

    private static void settings(int target) {
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
    }

    static int newTexture(boolean ext) {
        int[] t = new int[1];
        GLES20.glGenTextures(1, t, 0);
        int target = ext ? GLES11Ext.GL_TEXTURE_EXTERNAL_OES : GLES20.GL_TEXTURE_2D;
        GLES20.glBindTexture(target, t[0]);
        settings(target);
        return t[0];
    }

    static int texture(Bitmap b) {
        int t = newTexture(false);
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, b, 0);
        return t;
    }

    static void delete(int t) {
        GLES20.glDeleteTextures(1, new int[]{t}, 0);
    }

    void clear(int colour) {
        GLES20.glViewport(0, 0, w, h);
        GLES20.glClearColor(((colour >> 16) & 255) / 255f, ((colour >> 8) & 255) / 255f, (colour & 255) / 255f, 1);
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
    }

    /**
     * corners: x,y in pixels for top left, top right, bottom left, bottom right.
     * flipped: the texture's first row is at the bottom (video frames and copies of them).
     */
    void draw(int tex, boolean ext, boolean flipped, float[] corners, float[] matrix, float alpha, int outW, int outH) {
        float[] xy = new float[8];
        for (int i = 0; i < 4; i++) {
            xy[i * 2] = corners[i * 2] / outW * 2 - 1;
            xy[i * 2 + 1] = 1 - corners[i * 2 + 1] / outH * 2;
        }
        float top = flipped ? 1 : 0, bottom = 1 - top;
        pos.clear();
        pos.put(xy).position(0);
        uv.clear();
        uv.put(new float[]{0, top, 1, top, 0, bottom, 1, bottom}).position(0);
        int p = ext ? external : plain;
        GLES20.glUseProgram(p);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(ext ? GLES11Ext.GL_TEXTURE_EXTERNAL_OES : GLES20.GL_TEXTURE_2D, tex);
        int ap = GLES20.glGetAttribLocation(p, "p"), at = GLES20.glGetAttribLocation(p, "t");
        GLES20.glEnableVertexAttribArray(ap);
        GLES20.glVertexAttribPointer(ap, 2, GLES20.GL_FLOAT, false, 0, pos);
        GLES20.glEnableVertexAttribArray(at);
        GLES20.glVertexAttribPointer(at, 2, GLES20.GL_FLOAT, false, 0, uv);
        GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(p, "m"), 1, false, matrix, 0);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(p, "a"), alpha);
        GLES20.glEnable(GLES20.GL_BLEND);
        GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }

    void frame(long us) throws IOException {
        EGLExt.eglPresentationTimeANDROID(display, surface, us * 1000);
        if (!EGL14.eglSwapBuffers(display, surface)) throw new IOException("graphics stopped");
    }

    void release() {
        EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
        EGL14.eglDestroySurface(display, surface);
        EGL14.eglDestroyContext(display, context);
        EGL14.eglReleaseThread();
        EGL14.eglTerminate(display);
    }
}
