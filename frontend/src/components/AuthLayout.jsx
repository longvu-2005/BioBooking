import { FiCalendar, FiChevronRight, FiLink2, FiStar } from "react-icons/fi";
import BrandLogo from "./BrandLogo";
import "./AuthLayout.css";

function AuthLayout({ children }) {
    return (
        <div className="auth-layout">
            {/* Mobile top cloud & logo */}
            <div className="auth-layout__mobile-top">
                <BrandLogo />
            </div>

            {/* Left Showcase Panel (Desktop) */}
            <aside className="auth-layout__showcase" aria-label="Xem trước trang đặt lịch LongBio">
                <div className="showcase-card">
                    {/* Decorative pastel clouds */}
                    <svg
                        className="showcase-clouds showcase-clouds--top"
                        viewBox="0 0 600 180"
                        fill="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M350 40C375 18 415 16 442 36C462 12 505 10 532 32C560 22 595 36 600 66V0H320C325 18 336 32 350 40Z"
                            fill="#D8CCF0"
                            fillOpacity="0.65"
                        />
                        <path
                            d="M420 75C442 52 478 50 502 68C524 48 564 52 586 76C594 74 598 76 600 80V120H395C398 98 408 84 420 75Z"
                            fill="#E6DEF8"
                            fillOpacity="0.7"
                        />
                    </svg>

                    <div className="showcase-content">
                        <p className="showcase-eyebrow">
                            <span className="showcase-dot" aria-hidden="true" />
                            TRANG ĐẶT LỊCH CHO TIỆM
                        </p>
                        <h2 className="showcase-heading">
                            Biến lượt xem thành lịch hẹn
                            <span className="showcase-heading--accent">chỉ trong 30 giây</span>
                        </h2>

                        <div className="phone-stage">
                            <div className="phone-mockup">
                                <div className="phone-statusbar">
                                    <span>9:41</span>
                                    <span className="phone-battery" aria-hidden="true" />
                                </div>

                                <div className="phone-hero">
                                    <div className="phone-hero__leaf" aria-hidden="true">🌿</div>
                                    <div className="phone-hero__title">Mộc Studio</div>
                                    <div className="phone-hero__subtitle">CHĂM SÓC &amp; LÀM ĐẸP</div>
                                </div>

                                <div className="phone-body">
                                    <div className="phone-section-label">Chọn dịch vụ</div>

                                    <div className="phone-service-card">
                                        <div className="phone-service-icon phone-service-icon--green">💧</div>
                                        <div className="phone-service-info">
                                            <div className="phone-service-name">Gội đầu thư giãn</div>
                                            <div className="phone-service-meta">45 phút · 150.000 đ</div>
                                        </div>
                                        <FiChevronRight className="phone-service-arrow" />
                                    </div>

                                    <div className="phone-service-card">
                                        <div className="phone-service-icon phone-service-icon--amber">
                                            <FiStar />
                                        </div>
                                        <div className="phone-service-info">
                                            <div className="phone-service-name">Chăm sóc da</div>
                                            <div className="phone-service-meta">60 phút · 320.000 đ</div>
                                        </div>
                                        <FiChevronRight className="phone-service-arrow" />
                                    </div>

                                    <div className="phone-cta">Đặt lịch ngay</div>
                                    <div className="phone-powered">Trang đặt lịch trên LongBio</div>
                                </div>

                                <div className="phone-home-bar" aria-hidden="true" />
                            </div>

                            <div className="floating-badge floating-badge--bottom-left">
                                <span className="floating-badge__icon floating-badge__icon--purple">
                                    <FiLink2 />
                                </span>
                                <div>
                                    <div className="floating-badge__label">Liên kết đặt lịch</div>
                                    <div className="floating-badge__value floating-badge__value--purple">
                                        longbio.vn/mocstudio
                                    </div>
                                </div>
                            </div>

                            <div className="floating-badge floating-badge--mid-right">
                                <span className="floating-badge__icon floating-badge__icon--purple">
                                    <FiCalendar />
                                </span>
                                <div>
                                    <div className="floating-badge__value">Đã xác nhận lịch hẹn</div>
                                    <div className="floating-badge__label">Hôm nay · 14:00</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <svg
                        className="showcase-clouds showcase-clouds--bottom"
                        viewBox="0 0 600 180"
                        fill="none"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M0 110C35 72 95 70 132 102C165 65 225 65 262 100C300 60 370 62 405 104C445 72 510 76 545 112C568 98 588 102 600 114V180H0V110Z"
                            fill="#D6C4EA"
                            fillOpacity="0.6"
                        />
                        <path
                            d="M0 135C45 102 110 104 148 134C185 98 255 102 292 136C335 102 408 106 445 140C485 110 555 114 600 142V180H0V135Z"
                            fill="#BFA7DF"
                            fillOpacity="0.7"
                        />
                    </svg>
                </div>
            </aside>

            {/* Right Form Panel (Desktop) / Card (Mobile) */}
            <section className="auth-layout__form-panel">
                <div className="auth-layout__form-center">
                    <div className="auth-card">
                        <div className="auth-card__brand">
                            <BrandLogo />
                        </div>
                        {children}
                    </div>
                </div>

                <footer className="auth-layout__footer">
                    LongBio · Sáng lập bởi LONG
                </footer>
            </section>
        </div>
    );
}

export default AuthLayout;
