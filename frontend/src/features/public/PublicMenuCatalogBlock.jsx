import { useEffect, useMemo, useState } from "react";
import { getPublicMenu } from "../../services/publicService";
import { resolveMediaUrl } from "../../services/galleryService";

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function MenuItemCard({ item }) {
    const [imgFailed, setImgFailed] = useState(false);
    const isSoldOut = item.availabilityStatus === "sold_out";

    return (
        <article className={`pub-menu-item ${isSoldOut ? "is-sold-out" : ""}`}>
            {item.imageUrl && !imgFailed && (
                <div className="pub-menu-item__thumb">
                    <img
                        src={resolveMediaUrl(item.imageUrl)}
                        alt={item.name}
                        loading="lazy"
                        onError={() => setImgFailed(true)}
                    />
                </div>
            )}
            <div className="pub-menu-item__body">
                <div className="pub-menu-item__top">
                    <h4 className="pub-menu-item__name">{item.name}</h4>
                    <div className="pub-menu-item__badges">
                        {item.isFeatured && (
                            <span className="pub-menu-badge pub-menu-badge--featured">Nổi bật</span>
                        )}
                        {isSoldOut && (
                            <span className="pub-menu-badge pub-menu-badge--soldout">Tạm hết</span>
                        )}
                    </div>
                </div>
                {item.description && <p className="pub-menu-item__desc">{item.description}</p>}
                <div className="pub-menu-item__price">{formatCurrencyVND(item.price)}</div>
            </div>
        </article>
    );
}

function PublicMenuCatalogBlock({
    slug,
    title = "Thực đơn",
    containerStyle = {},
    initialOverrides = null
}) {
    const [fetchedMenuData, setFetchedMenuData] = useState(null);
    const [selectedCategoryId, setSelectedCategoryId] = useState("all");

    const menuData = initialOverrides?.menuData ?? fetchedMenuData;

    useEffect(() => {
        if (!slug || initialOverrides?.skipFetch || initialOverrides?.menuData) return undefined;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await getPublicMenu(slug, controller.signal);
                if (!controller.signal.aborted && res?.data) {
                    setFetchedMenuData(res.data);
                }
            } catch {
                // Keep empty gracefully if public menu is unavailable
            }
        })();
        return () => controller.abort();
    }, [slug, initialOverrides?.skipFetch, initialOverrides?.menuData]);

    const categories = useMemo(() => menuData?.categories || [], [menuData?.categories]);
    const items = useMemo(() => menuData?.items || [], [menuData?.items]);

    const groupedSections = useMemo(() => {
        if (items.length === 0) return [];
        const sections = [];
        const categorizedIds = new Set();

        for (const cat of categories) {
            const catItems = items.filter((item) => item.categoryId === cat.id);
            if (catItems.length > 0) {
                catItems.forEach((i) => categorizedIds.add(i.id));
                sections.push({
                    id: cat.id,
                    name: cat.name,
                    description: cat.description,
                    items: catItems
                });
            }
        }

        const uncategorized = items.filter((item) => !categorizedIds.has(item.id));
        if (uncategorized.length > 0) {
            sections.push({
                id: "other",
                name: sections.length > 0 ? "Món khác" : "Danh sách món",
                description: null,
                items: uncategorized
            });
        }

        return sections;
    }, [categories, items]);

    const visibleSections =
        selectedCategoryId === "all"
            ? groupedSections
            : groupedSections.filter((sec) => sec.id === selectedCategoryId);

    return (
        <div className="wb-block wb-block--menu pub-menu-catalog" style={containerStyle}>
            <h3 className="wb-block-title pub-section-title">{title}</h3>

            {items.length === 0 ? (
                <p className="wb-placeholder-text pub-muted">Cửa hàng chưa cập nhật thực đơn công khai.</p>
            ) : (
                <>
                    {groupedSections.length > 1 && (
                        <div className="pub-menu-tabs" role="tablist" aria-label="Danh mục thực đơn">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={selectedCategoryId === "all"}
                                className={`pub-menu-tab ${selectedCategoryId === "all" ? "is-active" : ""}`}
                                onClick={() => setSelectedCategoryId("all")}
                            >
                                Tất cả ({items.length})
                            </button>
                            {groupedSections.map((sec) => (
                                <button
                                    key={sec.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={selectedCategoryId === sec.id}
                                    className={`pub-menu-tab ${selectedCategoryId === sec.id ? "is-active" : ""}`}
                                    onClick={() => setSelectedCategoryId(sec.id)}
                                >
                                    {sec.name} ({sec.items.length})
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="pub-menu-sections">
                        {visibleSections.map((sec) => (
                            <section key={sec.id} className="pub-menu-section">
                                {groupedSections.length > 1 && (
                                    <div className="pub-menu-section__head">
                                        <h4 className="pub-menu-section__title">{sec.name}</h4>
                                        {sec.description && (
                                            <p className="pub-menu-section__desc">{sec.description}</p>
                                        )}
                                    </div>
                                )}
                                <div className="pub-menu-grid">
                                    {sec.items.map((item) => (
                                        <MenuItemCard key={item.id} item={item} />
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

export default PublicMenuCatalogBlock;
