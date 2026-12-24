import { useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiCalendar, FiLayers, FiLink2 } from "react-icons/fi";

const MARQUEE_ITEMS = [
    "Trang Bio",
    "✦ Đặt lịch dịch vụ",
    "✦ Đặt bàn nhà hàng",
    "✦ Menu số",
    "✦ Thư viện ảnh",
    "✦ Trợ lý AI"
];

function HomeHeroSection() {
    const [tilt, setTilt] = useState({ rx: 4, ry: -14 });

    const handlePointerMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 20;
        const rx = -((e.clientY - rect.top) / rect.height - 0.5) * 16;
        setTilt({ rx, ry });
    };

    const handlePointerLeave = () => {
        setTilt({ rx: 4, ry: -14 });
    };

    return (
        <>
            <section
                id="top"
                className="lb-home-section lb-home-hero"
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
            >
                <div className="lb-home-hero__fx" aria-hidden="true">
                    <div className="lb-home-hero__glow lb-home-hero__glow--1" />
                    <div className="lb-home-hero__glow lb-home-hero__glow--2" />
                    <span className="lb-home-hero__orbit lb-home-hero__orbit--1" />
                    <span className="lb-home-hero__orbit lb-home-hero__orbit--2" />
                    <span className="lb-home-hero__orbit lb-home-hero__orbit--3" />
                </div>

                <div className="lb-home-container lb-home-two">
                    <div className="lb-home-hero__copy">
                        <span className="lb-home-eyebrow">Nền tảng tạo trang Bio kinh doanh cá nhân</span>
                        <h1 className="lb-home-h1">
                            <span className="lb-home-h1__line">Your Business.</span>
                            <span className="lb-home-h1__line lb-home-h1__gradient">Your Bio.</span>
                        </h1>
                        <p className="lb-home-lead">
                            <strong className="lb-home-lead__strong">
                                Một trang Bio. Mọi điều về thương hiệu của bạn.
                            </strong>
                            <br />
                            Một trang đẹp để giới thiệu thương hiệu, trưng bày những gì bạn cung cấp
                            và kết nối với khách hàng.
                        </p>
                        <div className="lb-home-row">
                            <Link to="/register" className="lb-home-btn lb-home-btn--primary lb-home-btn--lg">
                                <span>Tạo Bio của bạn</span>
                                <FiArrowRight />
                            </Link>
                            <a href="#features" className="lb-home-btn lb-home-btn--ghost lb-home-btn--lg">
                                Khám phá LongBio
                            </a>
                        </div>
                    </div>

                    <div className="lb-home-stage">
                        <div className="lb-home-ring" aria-hidden="true" />
                        <div className="lb-home-ring lb-home-ring--inner" aria-hidden="true" />

                        {/* Desktop Bio card behind phone */}
                        <div className="lb-home-desktop-card" aria-hidden="true">
                            <div className="lb-home-desktop-card__bar">
                                <span /><span /><span />
                                <em>longbio.vn/an-nhien-spa</em>
                            </div>
                            <div className="lb-home-desktop-card__cover" />
                            <div className="lb-home-desktop-card__meta">
                                <strong>An Nhiên Spa</strong>
                                <span>Spa &amp; Salon · 09:00 – 21:00</span>
                            </div>
                            <div className="lb-home-desktop-card__grid">
                                <div>Gội dưỡng sinh · 250k</div>
                                <div>Massage cổ vai · 300k</div>
                            </div>
                        </div>

                        {/* 3D Phone Bio mockup */}
                        <div
                            className="lb-home-phone"
                            style={{
                                transform: `rotateY(${tilt.ry}deg) rotateX(${tilt.rx}deg)`
                            }}
                            aria-label="Minh họa trang Bio trên điện thoại"
                        >
                            <div className="lb-home-phone__cover" />
                            <div className="lb-home-phone__avatar">AN</div>
                            <div className="lb-home-phone__title">An Nhiên Spa</div>
                            <div className="lb-home-phone__sub">Thư giãn giữa lòng phố</div>
                            <div className="lb-home-phone__item">
                                <span>Gội dưỡng sinh 60p</span>
                                <b>250k</b>
                            </div>
                            <div className="lb-home-phone__item">
                                <span>Massage cổ vai gáy</span>
                                <b>300k</b>
                            </div>
                            <div className="lb-home-phone__gallery" aria-hidden="true">
                                <i /><i /><i />
                            </div>
                            <div className="lb-home-phone__cta">Đặt lịch ngay ›</div>
                        </div>

                        <span className="lb-home-float lb-home-float--1">
                            <FiLayers size={14} /> Menu và bảng giá
                        </span>
                        <span className="lb-home-float lb-home-float--2">
                            <FiCalendar size={14} /> Đặt lịch, đặt bàn
                        </span>
                        <span className="lb-home-float lb-home-float--3">
                            <FiLink2 size={14} /> Một đường link
                        </span>
                    </div>
                </div>
            </section>

            <div className="lb-home-marquee" aria-hidden="true">
                <div className="lb-home-marquee__track">
                    {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map(
                        (text, idx) => (
                            <span key={`${text}_${idx}`}>{text}</span>
                        )
                    )}
                </div>
            </div>
        </>
    );
}

export default HomeHeroSection;
