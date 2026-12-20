import { FiAlertTriangle, FiCalendar, FiClock, FiImage, FiMapPin, FiPhone, FiShare2 } from "react-icons/fi";
import PublicBookingWidget from "../../public/PublicBookingWidget";
import PublicMenuCatalogBlock from "../../public/PublicMenuCatalogBlock";
import PublicTableReservationWidget from "../../public/PublicTableReservationWidget";
import DropSlot from "./DropSlot";
import { getComponentDefinition } from "../registry/componentRegistry";
import {
    formatCurrencyVnd,
    isNodeVisibleOnDevice,
    mergeResponsiveLayout,
    mergeResponsiveStyles,
    resolveGridAndGapStyles
} from "./styleUtils";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const TEXT_STYLE_KEYS = [
    "fontFamily",
    "fontSize",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
    "textAlign",
    "textDecoration",
    "color"
];

const pickTextStyles = (inlineStyles) => {
    const result = {};
    for (const key of TEXT_STYLE_KEYS) {
        if (inlineStyles[key] !== undefined) {
            result[key] = inlineStyles[key];
        }
    }
    return result;
};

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
    showHiddenElements = true,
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
    if (!visible && (mode === "preview" || !showHiddenElements)) {
        return null;
    }

    const props = { ...def.defaultProps, ...(node.props || {}) };
    const inlineStyles = mergeResponsiveStyles(node.styles, node.responsive, device);
    const layoutStyles = mergeResponsiveLayout(node.layout, node.responsive, device);
    const textInlineStyles = pickTextStyles(inlineStyles);
    const isDimmed = !visible && mode === "builder";
    const assetsMap = liveData?.assetsMap && typeof liveData.assetsMap === "object" ? liveData.assetsMap : {};

    const resolveAssetEntry = (rawAssetId) => {
        if (!rawAssetId || typeof rawAssetId !== "string") return null;
        return assetsMap[rawAssetId] || assetsMap[rawAssetId.toLowerCase()] || null;
    };

    const renderInner = () => {
        switch (node.type) {
            case "Heading": {
                const Tag = ["h1", "h2", "h3", "h4"].includes(props.level) ? props.level : "h2";
                return (
                    <Tag className={`wb-heading wb-heading--${Tag}`} style={textInlineStyles}>
                        {props.text}
                    </Tag>
                );
            }

            case "Text":
                return (
                    <p className="wb-text" style={textInlineStyles}>
                        {props.text}
                    </p>
                );

            case "Image": {
                const resolvedAsset = resolveAssetEntry(props.assetId);
                const resolvedUrl = resolvedAsset?.url || resolvedAsset?.publicUrl || null;
                if (props.assetId && resolvedUrl) {
                    const imgStyle = {
                        objectFit: props.objectFit || "cover",
                        width: "100%",
                        display: "block"
                    };
                    if (inlineStyles.borderRadius !== undefined) {
                        imgStyle.borderRadius = inlineStyles.borderRadius;
                    }
                    return (
                        <div className="wb-image-wrap">
                            <img
                                src={resolvedUrl}
                                alt={props.alt || resolvedAsset.fileName || "Website image"}
                                className="wb-image"
                                style={imgStyle}
                            />
                        </div>
                    );
                }
                return (
                    <div
                        className="wb-image-placeholder"
                        style={
                            inlineStyles.borderRadius !== undefined
                                ? { borderRadius: inlineStyles.borderRadius }
                                : undefined
                        }
                    >
                        <FiImage className="wb-image-placeholder__icon" />
                        <span className="wb-image-placeholder__label">
                            {props.assetId
                                ? "Ảnh không khả dụng hoặc đã bị xóa"
                                : "Hình ảnh (Chưa chọn Asset)"}
                        </span>
                        {props.alt && <span className="wb-image-placeholder__alt">{props.alt}</span>}
                    </div>
                );
            }

            case "Button": {
                const btnStyle = { ...textInlineStyles };
                if (inlineStyles.backgroundColor !== undefined) {
                    btnStyle.background = inlineStyles.backgroundColor;
                }
                if (inlineStyles.borderRadius !== undefined) {
                    btnStyle.borderRadius = inlineStyles.borderRadius;
                }
                if (inlineStyles.borderWidth !== undefined) {
                    btnStyle.borderWidth = inlineStyles.borderWidth;
                    btnStyle.borderStyle = inlineStyles.borderStyle || "solid";
                }
                if (inlineStyles.borderColor !== undefined) {
                    btnStyle.borderColor = inlineStyles.borderColor;
                }
                if (inlineStyles.boxShadow !== undefined) {
                    btnStyle.boxShadow = inlineStyles.boxShadow;
                }
                return (
                    <div className="wb-button-wrap" style={{ textAlign: inlineStyles.textAlign || "left" }}>
                        <button
                            type="button"
                            className="wb-cta-btn"
                            style={btnStyle}
                            onClick={(e) => {
                                if (mode === "builder") e.preventDefault();
                            }}
                        >
                            {props.label || "Đặt lịch ngay"}
                        </button>
                    </div>
                );
            }

            case "Gallery": {
                const { style: galleryGridStyle } = resolveGridAndGapStyles(node, props, device, {
                    defaultColumns: 3,
                    defaultGap: null
                });
                const assetIds = Array.isArray(props.assetIds) ? props.assetIds : [];
                return (
                    <div className="wb-gallery">
                        {props.title && <h3 className="wb-block-title">{props.title}</h3>}
                        <div className="wb-gallery__grid" style={galleryGridStyle}>
                            {(assetIds.length > 0 ? assetIds : ["slot-1", "slot-2", "slot-3"]).map((item, idx) => {
                                const resolvedAsset = assetIds.length > 0 ? resolveAssetEntry(item) : null;
                                const resolvedUrl = resolvedAsset?.url || resolvedAsset?.publicUrl || null;
                                if (resolvedUrl) {
                                    return (
                                        <div key={`${item}_${idx}`} className="wb-gallery__item wb-gallery__item--image">
                                            <img
                                                src={resolvedUrl}
                                                alt={resolvedAsset.fileName || `Gallery item ${idx + 1}`}
                                                className="wb-gallery__img"
                                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                            />
                                        </div>
                                    );
                                }
                                return (
                                    <div key={`${item}_${idx}`} className="wb-gallery__item">
                                        <FiImage />
                                        <span>
                                            {assetIds.length > 0
                                                ? "Ảnh không khả dụng"
                                                : "Ảnh mẫu"}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            }

            case "Columns":
            case "Grid": {
                const { columns: cols, style: containerGridStyle } = resolveGridAndGapStyles(
                    node,
                    props,
                    device,
                    { defaultColumns: 2, defaultGap: 16 }
                );
                const explicitDisplay =
                    ((device === "tablet" || device === "mobile") && node?.responsive?.[device]?.layout?.display) ||
                    node?.layout?.display;
                const isNonGridContainer = explicitDisplay === "flex" || explicitDisplay === "block";
                const mergedContainerStyle = isNonGridContainer
                    ? {
                          ...layoutStyles,
                          ...(containerGridStyle.gap !== undefined ? { gap: containerGridStyle.gap } : {})
                      }
                    : {
                          ...layoutStyles,
                          ...containerGridStyle
                      };
                const children = Array.isArray(node.children) ? node.children : [];
                return (
                    <div
                        className={`wb-container-block wb-container-block--${node.type.toLowerCase()}`}
                        style={mergedContainerStyle}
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
                const { style: servicesListStyle } = resolveGridAndGapStyles(node, props, device, {
                    defaultColumns: null,
                    defaultGap: null
                });
                return (
                    <div className="wb-services" style={textInlineStyles}>
                        {props.title && (
                            <h3 className="wb-block-title" style={textInlineStyles}>
                                {props.title}
                            </h3>
                        )}
                        {services.length > 0 ? (
                            <div className="wb-services__list" style={servicesListStyle}>
                                {services.map((svc) => (
                                    <div key={svc.id} className="wb-services__card">
                                        <div>
                                            <div className="wb-services__name" style={textInlineStyles}>
                                                {svc.name}
                                            </div>
                                            {svc.description && (
                                                <div className="wb-services__desc" style={textInlineStyles}>
                                                    {svc.description}
                                                </div>
                                            )}
                                        </div>
                                        <div className="wb-services__meta">
                                            {props.showPrices !== false && (
                                                <span className="wb-services__price" style={textInlineStyles}>
                                                    {formatCurrencyVnd(svc.price)}
                                                </span>
                                            )}
                                            {props.showDuration !== false && (
                                                <span className="wb-services__dur" style={textInlineStyles}>
                                                    {svc.durationMinutes} phút
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="wb-dynamic-placeholder" style={textInlineStyles}>
                                Dữ liệu dịch vụ sẽ hiển thị tự động từ danh sách dịch vụ đang hoạt động của tiệm.
                            </div>
                        )}
                    </div>
                );
            }

            case "Booking": {
                const services = Array.isArray(liveData?.services) ? liveData.services : [];
                const availabilities = Array.isArray(liveData?.availabilities) ? liveData.availabilities : [];
                const bookingStyle = { ...textInlineStyles };
                if (inlineStyles.backgroundColor !== undefined) {
                    bookingStyle.background = inlineStyles.backgroundColor;
                }
                if (inlineStyles.borderRadius !== undefined) {
                    bookingStyle.borderRadius = inlineStyles.borderRadius;
                }
                if (inlineStyles.borderWidth !== undefined) {
                    bookingStyle.borderWidth = inlineStyles.borderWidth;
                    bookingStyle.borderStyle = inlineStyles.borderStyle || "solid";
                }
                if (inlineStyles.borderColor !== undefined) {
                    bookingStyle.borderColor = inlineStyles.borderColor;
                }
                if (inlineStyles.boxShadow !== undefined) {
                    bookingStyle.boxShadow = inlineStyles.boxShadow;
                }
                if (mode === "public" && liveData?.profile?.slug) {
                    return (
                        <PublicBookingWidget
                            slug={liveData.profile.slug}
                            services={services}
                            title={props.title || "Đặt lịch ngay"}
                            bookingStyle={bookingStyle}
                        />
                    );
                }
                return (
                    <div className="wb-booking-preview" style={bookingStyle}>
                        <div className="wb-booking-preview__header">
                            <FiCalendar />
                            <div>
                                <h3 className="wb-block-title" style={textInlineStyles}>
                                    {props.title || "Đặt lịch ngay"}
                                </h3>
                                <p className="wb-booking-preview__sub" style={textInlineStyles}>
                                    Khối đặt lịch trực tuyến (Chế độ xem trước — không gửi booking thực tế)
                                </p>
                            </div>
                        </div>

                        <div className="wb-booking-preview__summary" style={textInlineStyles}>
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

            case "MenuCatalog": {
                if (mode === "public" && liveData?.profile?.slug) {
                    return (
                        <PublicMenuCatalogBlock
                            slug={liveData.profile.slug}
                            title={props.title || "Thực đơn của quán"}
                            containerStyle={inlineStyles}
                        />
                    );
                }
                return (
                    <div className="wb-block wb-block--menu" style={inlineStyles}>
                        <h3 className="wb-block-title" style={textInlineStyles}>
                            {props.title || "Thực đơn của quán"}
                        </h3>
                        <p className="wb-placeholder-text" style={textInlineStyles}>
                            Khối hiển thị thực đơn công khai cho Nhà hàng / Café (tự động đồng bộ từ Quản lý Thực đơn).
                        </p>
                    </div>
                );
            }

            case "TableReservation": {
                if (mode === "public" && liveData?.profile?.slug) {
                    return (
                        <PublicTableReservationWidget
                            slug={liveData.profile.slug}
                            title={props.title || "Đặt bàn trực tuyến"}
                            containerStyle={inlineStyles}
                        />
                    );
                }
                return (
                    <div className="wb-booking-preview" style={inlineStyles}>
                        <div className="wb-booking-preview__header">
                            <FiCalendar />
                            <div>
                                <h3 className="wb-block-title" style={textInlineStyles}>
                                    {props.title || "Đặt bàn trực tuyến"}
                                </h3>
                                <p className="wb-booking-preview__sub" style={textInlineStyles}>
                                    Khối đặt bàn nhà hàng/café (Chế độ xem trước — không gửi yêu cầu thực tế)
                                </p>
                            </div>
                        </div>
                        <button type="button" className="wb-cta-btn wb-cta-btn--disabled" disabled>
                            Đặt bàn (Preview Only)
                        </button>
                    </div>
                );
            }

            case "Pricing": {
                const items = Array.isArray(props.items) ? props.items : [];
                const { style: pricingListStyle } = resolveGridAndGapStyles(node, props, device, {
                    defaultColumns: null,
                    defaultGap: null
                });
                return (
                    <div className="wb-pricing" style={textInlineStyles}>
                        {props.title && (
                            <h3 className="wb-block-title" style={textInlineStyles}>
                                {props.title}
                            </h3>
                        )}
                        {items.length > 0 ? (
                            <div className="wb-pricing__list" style={pricingListStyle}>
                                {items.map((item, idx) => (
                                    <div key={`${item.name}_${idx}`} className="wb-pricing__row" style={textInlineStyles}>
                                        <span>{item.name}</span>
                                        <strong>{item.price}</strong>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="wb-dynamic-placeholder" style={textInlineStyles}>
                                Bảng giá chưa có mục nào.
                            </div>
                        )}
                    </div>
                );
            }

            case "Contact": {
                const profile = liveData?.profile;
                return (
                    <div className="wb-contact" style={textInlineStyles}>
                        {props.title && (
                            <h3 className="wb-block-title" style={textInlineStyles}>
                                {props.title}
                            </h3>
                        )}
                        <div className="wb-contact__items">
                            {props.showAddress !== false && (
                                <div className="wb-contact__item" style={textInlineStyles}>
                                    <FiMapPin />
                                    <span>{profile?.address || "Địa chỉ cửa hàng (đồng bộ từ Profile)"}</span>
                                </div>
                            )}
                            {props.showPhone !== false && (
                                <div className="wb-contact__item" style={textInlineStyles}>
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
                    <div className="wb-social" style={textInlineStyles}>
                        {props.showZalo !== false && (
                            <span className="wb-social__pill" style={textInlineStyles}>
                                <FiShare2 /> Zalo {profile?.zaloUrl ? "✓" : "(Chưa gắn)"}
                            </span>
                        )}
                        {props.showFacebook !== false && (
                            <span className="wb-social__pill" style={textInlineStyles}>
                                <FiShare2 /> Facebook {profile?.facebookUrl ? "✓" : "(Chưa gắn)"}
                            </span>
                        )}
                        {props.showPhone !== false && (
                            <span className="wb-social__pill" style={textInlineStyles}>
                                <FiPhone /> Hotline {profile?.phone || ""}
                            </span>
                        )}
                    </div>
                );
            }

            case "Footer":
                return (
                    <footer className="wb-footer" style={textInlineStyles}>
                        {props.text || "Powered by LongBio"}
                    </footer>
                );

            default:
                return <UnknownComponentFallback type={node.type} id={node.id} />;
        }
    };

    const wrapperStyles =
        node.type === "Button" || node.type === "Booking"
            ? {
                  ...inlineStyles,
                  backgroundColor: undefined,
                  borderRadius: undefined,
                  borderWidth: undefined,
                  borderStyle: undefined,
                  borderColor: undefined,
                  boxShadow: undefined
              }
            : inlineStyles;

    return (
        <div
            className={`wb-component ${isDimmed ? "is-hidden-on-device" : ""}`}
            style={wrapperStyles}
        >
            {isDimmed && <span className="wb-device-hidden-badge">Ẩn trên {device}</span>}
            {renderInner()}
        </div>
    );
}

export default ComponentRenderer;
