import { useState } from "react";
import { FiCheck, FiShare2, FiZap } from "react-icons/fi";
import { DASHBOARD_DEMO_STORES } from "../homeData";

const STORE_NAMES = Object.keys(DASHBOARD_DEMO_STORES);
const DASH_TABS = ["Nội dung Bio", "Dịch vụ, menu, ảnh", "Yêu cầu đặt chỗ"];
const SHARE_CHANNELS = [
    "Facebook",
    "TikTok",
    "Instagram",
    "Zalo",
    "Danh thiếp",
    "Poster",
    "QR tại cửa hàng"
];

function StaticDemoQrSvg() {
    // Crisp decorative QR-style matrix linking conceptually to https://longbio.vn (valid URL, zero external CDN)
    return (
        <svg
            viewBox="0 0 120 120"
            width="168"
            height="168"
            role="img"
            aria-label="Mã QR dẫn tới https://longbio.vn"
            className="lb-home-qr__svg"
        >
            <rect width="120" height="120" rx="8" fill="#ffffff" />
            {/* Top-left finder */}
            <rect x="10" y="10" width="28" height="28" rx="4" fill="#0A0D1F" />
            <rect x="15" y="15" width="18" height="18" rx="2" fill="#ffffff" />
            <rect x="19" y="19" width="10" height="10" rx="1" fill="#0A0D1F" />
            {/* Top-right finder */}
            <rect x="82" y="10" width="28" height="28" rx="4" fill="#0A0D1F" />
            <rect x="87" y="15" width="18" height="18" rx="2" fill="#ffffff" />
            <rect x="91" y="19" width="10" height="10" rx="1" fill="#0A0D1F" />
            {/* Bottom-left finder */}
            <rect x="10" y="82" width="28" height="28" rx="4" fill="#0A0D1F" />
            <rect x="15" y="87" width="18" height="18" rx="2" fill="#ffffff" />
            <rect x="19" y="91" width="10" height="10" rx="1" fill="#0A0D1F" />
            {/* Center brand emblem */}
            <rect x="48" y="48" width="24" height="24" rx="6" fill="#4f63ff" />
            <path d="M56 54v12h9" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {/* Data modules */}
            <g fill="#0A0D1F">
                <rect x="46" y="12" width="6" height="6" />
                <rect x="58" y="12" width="6" height="6" />
                <rect x="68" y="18" width="6" height="6" />
                <rect x="46" y="24" width="6" height="6" />
                <rect x="56" y="30" width="10" height="6" />
                <rect x="12" y="48" width="6" height="6" />
                <rect x="24" y="48" width="6" height="6" />
                <rect x="18" y="60" width="8" height="6" />
                <rect x="32" y="64" width="6" height="6" />
                <rect x="84" y="48" width="6" height="6" />
                <rect x="96" y="48" width="8" height="6" />
                <rect x="84" y="62" width="10" height="6" />
                <rect x="100" y="62" width="6" height="6" />
                <rect x="48" y="84" width="6" height="6" />
                <rect x="60" y="84" width="8" height="6" />
                <rect x="76" y="84" width="6" height="6" />
                <rect x="92" y="84" width="10" height="6" />
                <rect x="54" y="96" width="8" height="6" />
                <rect x="70" y="96" width="6" height="6" />
                <rect x="84" y="96" width="6" height="6" />
                <rect x="98" y="98" width="8" height="8" />
            </g>
        </svg>
    );
}

function HomePlatformShowcaseSection() {
    const [activeStore, setActiveStore] = useState(STORE_NAMES[0]);
    const [activeTab, setActiveTab] = useState(0);
    const [showAiPlan, setShowAiPlan] = useState(false);
    const [aiStatus, setAiStatus] = useState("");

    const storeObj = DASHBOARD_DEMO_STORES[activeStore] || DASHBOARD_DEMO_STORES[STORE_NAMES[0]];
    const tabItems = storeObj.tabs[activeTab] || [];

    return (
        <>
            {/* Section 7: Dashboard / Multi-Store */}
            <section id="manage" className="lb-home-section">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">Một tài khoản. Quản lý nhiều cửa hàng.</h2>
                    <p className="lb-home-lead">
                        Chuyển nhanh giữa các cơ sở trong cùng một tài khoản chủ. Mỗi cửa hàng có
                        trang Bio, hình ảnh, thực đơn/dịch vụ và lịch đặt hoàn toàn độc lập
                        (giao diện minh họa sản phẩm).
                    </p>

                    <div className="lb-home-stores-row">
                        {STORE_NAMES.map((name) => {
                            const isSelected = activeStore === name;
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    className={`lb-home-panel lb-home-store-card ${isSelected ? "is-selected" : ""}`}
                                    onClick={() => setActiveStore(name)}
                                    aria-pressed={isSelected}
                                >
                                    <strong>{name}</strong>
                                    <span>{DASHBOARD_DEMO_STORES[name].type}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="lb-home-panel lb-home-dash-demo">
                        <div className="lb-home-dash-demo__top">
                            <span className="lb-home-panel__tag">
                                Đang xem minh họa: {activeStore} ({storeObj.type})
                            </span>
                            <div className="lb-home-opt-row" role="tablist" aria-label="Khu vực quản lý">
                                {DASH_TABS.map((label, idx) => (
                                    <button
                                        key={label}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === idx}
                                        className={`lb-home-opt ${activeTab === idx ? "is-selected" : ""}`}
                                        onClick={() => setActiveTab(idx)}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="lb-home-dash-demo__list" role="tabpanel">
                            {tabItems.map((line) => (
                                <div key={line} className="lb-home-phone__item">
                                    <span>{line}</span>
                                    <b>Minh họa</b>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 8: AI Website Assistant */}
            <section className="lb-home-section">
                <div className="lb-home-container lb-home-two">
                    <div>
                        <span className="lb-home-eyebrow">
                            <FiZap size={13} /> AI Website Assistant
                        </span>
                        <h2 className="lb-home-h2">Tạo nhanh hơn với trợ lý AI.</h2>
                        <p className="lb-home-lead">
                            Bạn mô tả thương hiệu bằng ngôn ngữ tự nhiên, AI đề xuất bố cục và nội
                            dung phù hợp. Bạn luôn xem trước trước khi quyết định áp dụng —{" "}
                            <strong className="lb-home-lead__strong">
                                AI không bao giờ tự xuất bản hoặc tự thay đổi trang khi chưa được bạn
                                đồng ý.
                            </strong>
                        </p>
                    </div>

                    <div className="lb-home-panel">
                        <span className="lb-home-panel__tag">Minh họa tĩnh · Không gọi AI thật</span>
                        <div className="lb-home-ai-prompt">
                            “Làm trang Bio cho quán cà phê yên tĩnh ở Hà Nội, tông ấm, có menu đồ
                            uống và góc ảnh không gian.”
                        </div>
                        <div className="lb-home-row">
                            <button
                                type="button"
                                className="lb-home-btn lb-home-btn--ghost"
                                onClick={() => {
                                    setShowAiPlan(true);
                                    setAiStatus("");
                                }}
                            >
                                Xem đề xuất mẫu
                            </button>
                        </div>

                        {showAiPlan && (
                            <div className="lb-home-ai-plan">
                                <div className="lb-home-phone__item">
                                    <span>1. Hero ảnh bìa nắng sớm &amp; lời chào thương hiệu</span>
                                    <b>Đề xuất</b>
                                </div>
                                <div className="lb-home-phone__item">
                                    <span>2. Menu đồ uống nổi bật &amp; bảng giá rõ ràng</span>
                                    <b>Đề xuất</b>
                                </div>
                                <div className="lb-home-phone__item">
                                    <span>3. Thư viện ảnh, địa chỉ, giờ mở cửa &amp; liên hệ</span>
                                    <b>Đề xuất</b>
                                </div>
                                <div className="lb-home-row">
                                    <button
                                        type="button"
                                        className="lb-home-btn lb-home-btn--primary"
                                        onClick={() =>
                                            setAiStatus(
                                                "Đã áp dụng vào bản nháp mô phỏng (chưa xuất bản)."
                                            )
                                        }
                                    >
                                        Áp dụng đề xuất vào bản nháp
                                    </button>
                                </div>
                            </div>
                        )}

                        {aiStatus && (
                            <p className="lb-home-status" role="status">
                                <FiCheck size={14} /> {aiStatus}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            {/* Section 9: One Bio, One Link + QR */}
            <section id="link" className="lb-home-section">
                <div className="lb-home-container lb-home-two">
                    <div>
                        <h2 className="lb-home-h2">Một Bio, một đường link duy nhất.</h2>
                        <div className="lb-home-one-pill lb-home-one-pill--sm">
                            longbio.vn/an-nhien-spa
                        </div>
                        <p className="lb-home-lead">
                            Đặt đường link Bio của bạn ở bất cứ nơi nào khách hàng nhìn thấy bạn —
                            từ mạng xã hội đến ấn phẩm in ấn tại cửa hàng.
                        </p>
                        <div className="lb-home-share-chips">
                            {SHARE_CHANNELS.map((ch) => (
                                <span key={ch} className="lb-home-cap-pill">
                                    <FiShare2 size={12} /> {ch}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="lb-home-qr-wrap">
                        <div className="lb-home-qr-card">
                            <StaticDemoQrSvg />
                            <a
                                href="https://longbio.vn"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="lb-home-qr-card__url"
                            >
                                https://longbio.vn
                            </a>
                            <small>Mã QR minh họa dẫn tới longbio.vn</small>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}

export default HomePlatformShowcaseSection;
