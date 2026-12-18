import { useEffect, useState } from "react";

export const VIEWPORT_BREAKPOINTS = Object.freeze({
    MOBILE_MAX: 767,
    TABLET_MAX: 1080
});

export function resolveDeviceFromWidth(width) {
    if (typeof width !== "number" || !Number.isFinite(width) || width < 0) {
        return "desktop";
    }
    if (width <= VIEWPORT_BREAKPOINTS.MOBILE_MAX) {
        return "mobile";
    }
    if (width <= VIEWPORT_BREAKPOINTS.TABLET_MAX) {
        return "tablet";
    }
    return "desktop";
}

function readCurrentViewportDevice(fallbackDevice = "desktop") {
    if (typeof window === "undefined") {
        return fallbackDevice;
    }
    if (typeof window.matchMedia === "function") {
        if (window.matchMedia(`(max-width: ${VIEWPORT_BREAKPOINTS.MOBILE_MAX}px)`).matches) {
            return "mobile";
        }
        if (window.matchMedia(`(max-width: ${VIEWPORT_BREAKPOINTS.TABLET_MAX}px)`).matches) {
            return "tablet";
        }
        return "desktop";
    }
    return resolveDeviceFromWidth(window.innerWidth);
}

export function useViewportDevice(defaultDevice = "desktop") {
    const [device, setDevice] = useState(() => readCurrentViewportDevice(defaultDevice));

    useEffect(() => {
        if (typeof window === "undefined") {
            return undefined;
        }

        const handleUpdate = () => {
            setDevice(readCurrentViewportDevice(defaultDevice));
        };

        handleUpdate();

        const mobileMql =
            typeof window.matchMedia === "function"
                ? window.matchMedia(`(max-width: ${VIEWPORT_BREAKPOINTS.MOBILE_MAX}px)`)
                : null;
        const tabletMql =
            typeof window.matchMedia === "function"
                ? window.matchMedia(`(max-width: ${VIEWPORT_BREAKPOINTS.TABLET_MAX}px)`)
                : null;

        const addMqlListener = (mql) => {
            if (!mql) return;
            if (typeof mql.addEventListener === "function") {
                mql.addEventListener("change", handleUpdate);
            } else if (typeof mql.addListener === "function") {
                mql.addListener(handleUpdate);
            }
        };

        const removeMqlListener = (mql) => {
            if (!mql) return;
            if (typeof mql.removeEventListener === "function") {
                mql.removeEventListener("change", handleUpdate);
            } else if (typeof mql.removeListener === "function") {
                mql.removeListener(handleUpdate);
            }
        };

        addMqlListener(mobileMql);
        addMqlListener(tabletMql);
        window.addEventListener("resize", handleUpdate);
        window.addEventListener("orientationchange", handleUpdate);

        return () => {
            removeMqlListener(mobileMql);
            removeMqlListener(tabletMql);
            window.removeEventListener("resize", handleUpdate);
            window.removeEventListener("orientationchange", handleUpdate);
        };
    }, [defaultDevice]);

    return device;
}

export default useViewportDevice;
