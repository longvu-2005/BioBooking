import { useEffect, useState } from "react";
import { getPublicMenu } from "../../services/publicService";

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function PublicMenuCatalogBlock({
    slug,
    title = "Thực đơn",
    containerStyle = {},
    initialOverrides = null
}) {
    const [menuData, setMenuData] = useState(initialOverrides?.menuData || null);

    useEffect(() => {
        if (!slug || initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await getPublicMenu(slug, controller.signal);
                if (!controller.signal.aborted && res?.data) {
                    setMenuData(res.data);
                }
            } catch {
                // Keep empty gracefully if public menu is unavailable
            }
        })();
        return () => controller.abort();
    }, [slug, initialOverrides?.skipFetch]);

    const items = menuData?.items || [];

    return (
        <div className="wb-block wb-block--menu" style={containerStyle}>
            <h3 className="wb-block-title">{title}</h3>
            {items.length === 0 ? (
                <p className="wb-placeholder-text">Chưa có món ăn / đồ uống công khai.</p>
            ) : (
                <div className="wb-services-grid">
                    {items.map((item) => (
                        <div key={item.id} className="wb-service-card">
                            {item.imageUrl && (
                                <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    style={{ width: "100%", height: "140px", objectFit: "cover", borderRadius: "8px", marginBottom: "0.5rem" }}
                                />
                            )}
                            <div className="wb-service-card__name">
                                {item.name}
                                {item.availabilityStatus === "sold_out" && " (Tạm hết)"}
                            </div>
                            <div className="wb-service-card__meta">
                                <span>{formatCurrencyVND(item.price)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default PublicMenuCatalogBlock;
