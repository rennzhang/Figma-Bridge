import { useEffect, useRef } from "react";

export function useSyncScroll<T extends HTMLElement>(
    enabled: boolean = true
): [React.RefObject<T>, React.RefObject<T>] {
    const ref1 = useRef<T>(null);
    const ref2 = useRef<T>(null);
    const isScrolling = useRef<"ref1" | "ref2" | null>(null);

    useEffect(() => {
        if (!enabled) return;

        const el1 = ref1.current;
        const el2 = ref2.current;

        if (!el1 || !el2) return;

        const handleScroll1 = () => {
            if (isScrolling.current === "ref2") return;
            isScrolling.current = "ref1";
            el2.scrollTop = el1.scrollTop;
            el2.scrollLeft = el1.scrollLeft;

            // Reset flag after a short delay
            clearTimeout((window as any).syncScrollTimer);
            (window as any).syncScrollTimer = setTimeout(() => {
                isScrolling.current = null;
            }, 50);
        };

        const handleScroll2 = () => {
            if (isScrolling.current === "ref1") return;
            isScrolling.current = "ref2";
            el1.scrollTop = el2.scrollTop;
            el1.scrollLeft = el2.scrollLeft;

            clearTimeout((window as any).syncScrollTimer);
            (window as any).syncScrollTimer = setTimeout(() => {
                isScrolling.current = null;
            }, 50);
        };

        el1.addEventListener("scroll", handleScroll1);
        el2.addEventListener("scroll", handleScroll2);

        return () => {
            el1.removeEventListener("scroll", handleScroll1);
            el2.removeEventListener("scroll", handleScroll2);
        };
    }, [enabled]);

    return [ref1, ref2];
}
