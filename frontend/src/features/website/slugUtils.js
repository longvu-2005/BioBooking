/**
 * Convert Vietnamese text into a URL-safe lowercase kebab-case slug.
 *
 * @param {string} value
 * @returns {string}
 */
export function slugifyVietnamese(value) {
    if (typeof value !== "string") return "";

    return value
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 100)
        .replace(/-+$/g, "");
}

/**
 * Sanitize manual slug input while keeping hyphens intact during typing.
 *
 * @param {string} value
 * @returns {string}
 */
export function sanitizeManualSlugInput(value) {
    if (typeof value !== "string") return "";

    return value
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "")
        .replace(/-{2,}/g, "-")
        .replace(/^-+/, "")
        .slice(0, 100);
}

/**
 * Build a human-readable URL preview string respecting Bio/Home vs Landing rules.
 *
 * @param {object} options
 * @param {"bio" | "landing"} options.pageType
 * @param {boolean} options.isHome
 * @param {string} options.slug
 * @returns {string}
 */
export function buildPublicPageUrlPreview({ pageType, isHome, slug }) {
    const cleanSlug = slugifyVietnamese(slug) || (pageType === "bio" ? "bio" : "ten-trang");
    if (pageType === "bio" && isHome) {
        return `Trang chủ Website (/) · /${cleanSlug}`;
    }
    return `/${cleanSlug}`;
}
