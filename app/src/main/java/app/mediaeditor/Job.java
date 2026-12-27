package app.mediaeditor;

/** One thing being saved: how far it is, and whether Cancel was tapped. */
class Job {
    volatile boolean cancelled;
    volatile double progress;
    private double from, span = 1;

    static final class Cancelled extends Exception {
    }

    /** The next steps fill this part of the whole bar. */
    void part(double start, double size) {
        from = start;
        span = size;
    }

    void at(double p) throws Cancelled {
        if (cancelled) throw new Cancelled();
        progress = from + span * Math.max(0, Math.min(1, p));
    }
}
