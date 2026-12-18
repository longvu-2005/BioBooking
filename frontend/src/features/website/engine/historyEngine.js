export const MAX_HISTORY_ENTRIES = 50;

const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

export const createHistoryState = (initialDocument = null) => ({
    past: [],
    present: initialDocument ? cloneJson(initialDocument) : null,
    future: []
});

export const canUndo = (history) => Boolean(Array.isArray(history?.past) && history.past.length > 0);

export const canRedo = (history) => Boolean(Array.isArray(history?.future) && history.future.length > 0);

export const pushHistoryState = (history, nextDocument, options = {}) => {
    if (!history || options.noOp || !nextDocument) {
        return history;
    }

    if (history.present === nextDocument) {
        return history;
    }

    if (history.present && JSON.stringify(history.present) === JSON.stringify(nextDocument)) {
        return history;
    }

    const nextPast = history.present
        ? [...history.past, history.present]
        : [...history.past];

    const boundedPast =
        nextPast.length > MAX_HISTORY_ENTRIES
            ? nextPast.slice(nextPast.length - MAX_HISTORY_ENTRIES)
            : nextPast;

    return {
        past: boundedPast,
        present: cloneJson(nextDocument),
        future: []
    };
};

export const undoHistory = (history) => {
    if (!canUndo(history)) {
        return { ok: false, history };
    }

    const previous = history.past[history.past.length - 1];
    const nextPast = history.past.slice(0, -1);
    const nextFuture = history.present ? [history.present, ...history.future] : [...history.future];

    return {
        ok: true,
        history: {
            past: nextPast,
            present: previous,
            future: nextFuture
        }
    };
};

export const redoHistory = (history) => {
    if (!canRedo(history)) {
        return { ok: false, history };
    }

    const next = history.future[0];
    const nextFuture = history.future.slice(1);
    const nextPast = history.present ? [...history.past, history.present] : [...history.past];
    const boundedPast =
        nextPast.length > MAX_HISTORY_ENTRIES
            ? nextPast.slice(nextPast.length - MAX_HISTORY_ENTRIES)
            : nextPast;

    return {
        ok: true,
        history: {
            past: boundedPast,
            present: next,
            future: nextFuture
        }
    };
};
