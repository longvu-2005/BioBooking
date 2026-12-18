import { FiAlertTriangle, FiCalendar, FiClock, FiImage, FiMapPin, FiPhone, FiShare2 } from "react-icons/fi";
import DropSlot from "./DropSlot";
import { getComponentDefinition } from "../registry/componentRegistry";
import { formatCurrencyVnd, isNodeVisibleOnDevice, mergeResponsiveLayout, mergeResponsiveStyles } from "./styleUtils";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function UnknownComponentFallback({ type, id }) {
    return (
        <div className="wb-fallback-box" role="alert">
            <FiAlertTriangle />
            <span>
                Component không hợp lệ hoặc chưa được hỗ trợ: <strong>{String(type || "Unknown")}</strong> ({id})
            </span>
        </div>
    );
}

function ComponentRenderer({
    node,
    device = "desktop",
    mode = "builder",
    liveData = null,
    renderChildren = null,
    dnd = null
}) {
    if (!node || typeof node !== "object") {
        return <UnknownComponentFallback type="InvalidNode" id="N/A" />;
    }

    const def = getComponentDefinition(node.type);
    if (!def) {
        return <UnknownComponentFallback type={node.type} id={node.id} />;
    }

    const visible = isNodeVisibleOnDevice(node.visibility, device);
    if (!visible && mode === "preview") {
        return null;
    }

    const props = { ...def.defaultProps, ...(node.props || {}) };
    const inlineStyles = mergeResponsiveStyles(node.styles, node.responsive, device);
    const layoutStyles = mergeResponsiveLayout(node.layout, node.responsive, device);
    const isDimmed = !visible && mode === "builder";

    const renderInner = () => {
        switch (node.type) {
            case "Heading": {
                const Tag = ["h1", "h2", "h3", "h4"].includes(props.level) ? props.level : "h2";
                return <Tag className={`wb-heading wb-heading--${Tag}`}>{props.text}</Tag>;
            }

            case "Text":
                return <p className="wb-text">{props.text}</p>;

            case "Image":
                return (
                    <div className="wb-image-placeholder">
                        <FiImage className="wb-image-placeholder__icon" />
                        <span className="wb-image-placeholder__label">
                            {props.assetId ? `Asset ID: ${props.assetId}` : "Hình ảnh (Chưa chọn Asset)"}
                        </span>
                        {props.alt && <span className="wb-image-placeholder__alt">{props.alt}</span>}
                    </div>
                );

            case "Button":
                return (
                    <div className="wb-button-wrap" style={{ textAlign: inlineStyles.textAlign || "left" }}>
                        <button
                            type="button"
                            className="wb-cta-btn"
                            onClick={(e) => {
                                if (mode === "builder") e.preventDefault();
                            }}
                        >
                            {props.label || "Đặt lịch ngay"}
                        </button>
                    </div>
                );

            case "Gallery": {
                const cols = device === "mobile" ? 1 : Math.min(4, Math.max(1, Number(props.columns) || 3));
                const assetIds = Array.isArray(props.assetIds) ? props.assetIds : [];
                return (
                    <div className="wb-gallery">
                        {props.title && <h3 className="wb-block-title">{props.title}</h3>}
                        <div
                            className="wb-gallery__grid"
                            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                        >
                            {(assetIds.length > 0 ? assetIds : ["slot-1", "slot-2", "slot-3"]).map((item, idx) => (
                                <div key={`${item}_${idx}`} className="wb-gallery__item">
                                    <FiImage />
                                    <span>{assetIds.length > 0 ? `Ảnh #${idx + 1}` : "Ảnh mẫu"}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            }

            case "Columns":
            case "Grid": {
                const cols = device === "mobile" ? 1 : Math.min(4, Math.max(1, Number(props.columns) || 2));
                const gap = Number.isFinite(Number(props.gap)) ? Number(props.gap) : 16;
                const children = Array.isArray(node.children) ? node.children : [];
                return (
                    <div
                        className={`wb-container-block wb-container-block--${node.type.toLowerCase()}`}
                        style={{
                            ...layoutStyles,
                            display: "grid",
                            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                            gap: `${gap}px`
                        }}
                    >
                        {children.length > 0 ? (
                            renderChildren ? renderChildren(children, node.id) : null
                        ) : mode === "builder" && dnd ? (
                            <div className="wb-container-empty wb-container-empty--droppable">
                                <DropSlot
                                    containerId={node.id}
                                    index={0}
                                    dnd={dnd}
                                    label={`Khối ${node.type} (${cols} cột) — Kéo component vào đây`}
                                />
                            </div>
                        ) : (
                            <div className="wb-container-empty">
                                Khối {node.type} ({cols} cột) — Chưa có component con
                            </div>
                        )}
                    </div>
                );
            }

            case "Services": {
                const services = Array.isArray(liveData?.services) ? liveData.services : [];
                return (
                    <div className="wb-services">
                        {props.title && <h3 className="wb-block-title">{props.title}</h3>}
                        {services.length > 0 ? (
                            <div className="wb-services__list">
                                {services.map((svc) => (
                                    <div key={svc.id} className="wb-services__card">
                                        <div>
                                            <div className="wb-services__name">{svc.name}</div>
                                            {svc.description && (
                                                <div className="wb-services__desc">{svc.description}</div>
                                            )}
                                        </div>
                                        <div className="wb-services__meta">
                                            {props.showPrices !== false && (
                                                <span className="wb-services__price">{formatCurrencyVnd(svc.price)}</span>
                                            )}
                                            {props.showDuration !== false && (
                                                <span className="wb-services__dur">{svc.durationMinutes} phút</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="wb-dynamic-placeholder">
                                Dữ liệu dịch vụ sẽ hiển thị tự động từ danh sách dịch vụ đang hoạt động của tiệm.
                            </div>
                        )}
                    </div>
                );
            }

            case "Booking": {
                const services = Array.isArray(liveData?.services) ? liveData.services : [];
                const availabilities = Array.isArray(liveData?.availabilities) ? liveData.availabilities : [];
                return (
                    <div className="wb-booking-preview">
                        <div className="wb-booking-preview__header">
                            <FiCalendar />
                            <div>
                                <h3 className="wb-block-title">{props.title || "Đặt lịch ngay"}</h3>
                                <p className="wb-booking-preview__sub">
                                    Khối đặt lịch trực tuyến (Chế độ xem trước — không gửi booking thực tế)
                                </p>
                            </div>
                        </div>

                        <div className="wb-booking-preview__summary">
                            <span>Dịch vụ khả dụng: <strong>{services.length}</strong></span>
                            {props.showWeeklyHours !== false && (
                                <span>
                                    <FiClock /> Lịch mở cửa:{" "}
                                    {availabilities.length > 0
                                        ? availabilities
                                              .filter((a) => !a.isDayOff)
                                              .map((a) => `${DAY_LABELS[a.dayOfWeek] || a.dayOfWeek} (${a.startTime}-${a.endTime})`)
                                              .slice(0, 3)
                                              .join(", ") || "Đã cấu hình"
                                        : "Chưa cấu hình khung giờ"}
                                </span>
                            )}
                        </div>

                        <button type="button" className="wb-cta-btn wb-cta-btn--disabled" disabled>
                            Đặt lịch (Preview Only)
                        </button>
                    </div>
                );
            }

            case "Pricing": {
                const items = Array.isArray(props.items) ? props.items : [];
                return (
                    <div className="wb-pricing">
                        {props.title && <h3 className="wb-block-title">{props.title}</h3>}
                        {items.length > 0 ? (
                            <div className="wb-pricing__list">
                                {items.map((item, idx) => (
                                    <div key={`${item.name}_${idx}`} className="wb-pricing__row">
                                        <span>{item.name}</span>
                                        <strong>{item.price}</strong>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="wb-dynamic-placeholder">Bảng giá chưa có mục nào.</div>
                        )}
                    </div>
                );
            }

            case "Contact": {
                const profile = liveData?.profile;
                return (
                    <div className="wb-contact">
                        {props.title && <h3 className="wb-block-title">{props.title}</h3>}
                        <div className="wb-contact__items">
                            {props.showAddress !== false && (
                                <div className="wb-contact__item">
                                    <FiMapPin />
                                    <span>{profile?.address || "Địa chỉ cửa hàng (đồng bộ từ Profile)"}</span>
                                </div>
                            )}
                            {props.showPhone !== false && (
                                <div className="wb-contact__item">
                                    <FiPhone />
                                    <span>{profile?.phone || "Số điện thoại liên hệ"}</span>
                                </div>
                            )}
                        </div>
                    </div>
                );
            }

            case "SocialLinks": {
                const profile = liveData?.profile;
                return (
                    <div className="wb-social">
                        {props.showZalo !== false && (
                            <span className="wb-social__pill">
                                <FiShare2 /> Zalo {profile?.zaloUrl ? "✓" : "(Chưa gắn)"}
                            </span>
                        )}
                        {props.showFacebook !== false && (
                            <span className="wb-social__pill">
                                <FiShare2 /> Facebook {profile?.facebookUrl ? "✓" : "(Chưa gắn)"}
                            </span>
                        )}
                        {props.showPhone !== false && (
                            <span className="wb-social__pill">
                                <FiPhone /> Hotline {profile?.phone || ""}
                            </span>
                        )}
                    </div>
                );
            }

            case "Footer":
                return <footer className="wb-footer">{props.text || "Powered by LongBio"}</footer>;

            default:
                return <UnknownComponentFallback type={node.type} id={node.id} />;
        }
    };

    return (
        <div
            className={`wb-component ${isDimmed ? "is-hidden-on-device" : ""}`}
            style={inlineStyles}
        >
            {isDimmed && <span className="wb-device-hidden-badge">Ẩn trên {device}</span>}
            {renderInner()}
        </div>
    );
}

export default ComponentRenderer;
