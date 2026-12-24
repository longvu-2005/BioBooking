import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import { FAQ_ITEMS } from "../homeData";

function HomeFaqAndCtaSection() {
    return (
        <>
            {/* Section 10: FAQ */}
            <section id="faq" className="lb-home-section">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">Câu hỏi thường gặp.</h2>
                    <div className="lb-home-faq-list">
                        {FAQ_ITEMS.map((item) => (
                            <details key={item.q} className="lb-home-faq-item">
                                <summary>{item.q}</summary>
                                <p>{item.a}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>

            {/* Section 11: Final CTA */}
            <section className="lb-home-section lb-home-end">
                <span className="lb-home-end__beam" aria-hidden="true" />
                <div className="lb-home-container lb-home-center">
                    <h2 className="lb-home-h2">
                        Thương hiệu của bạn xứng đáng có{" "}
                        <span className="lb-home-end__grad">không gian riêng.</span>
                    </h2>
                    <p className="lb-home-lead lb-home-lead--center">
                        Tạo một Bio đẹp và cho doanh nghiệp một đường link đáng để chia sẻ.
                    </p>
                    <div className="lb-home-row lb-home-row--center">
                        <Link to="/register" className="lb-home-cta">
                            <span className="lb-home-cta__in">
                                <span>Bắt đầu tạo Bio</span>
                                <FiArrowRight className="lb-home-cta__ar" />
                            </span>
                        </Link>
                        <a href="#features" className="lb-home-btn lb-home-btn--ghost lb-home-btn--lg">
                            Khám phá tính năng
                        </a>
                    </div>
                </div>
            </section>

            {/* Section 12: Footer */}
            <footer className="lb-home-footer">
                <div className="lb-home-container lb-home-footer__inner">
                    <div className="lb-home-footer__brand">
                        <a href="#top" className="lb-home-brand">
                            <span className="lb-home-brand__mark" aria-hidden="true">L</span>
                            <span>LongBio</span>
                        </a>
                        <p>Your Business. Your Bio.</p>
                    </div>

                    <div className="lb-home-footer__links">
                        <a href="#features">Sản phẩm</a>
                        <a href="#types">Mẫu Bio</a>
                        <a href="#why">Giới thiệu</a>
                        <a href="#link">Liên hệ</a>
                        <Link to="/login">Đăng nhập</Link>
                        <Link to="/register" className="lb-home-footer__register">
                            Đăng ký
                        </Link>
                    </div>
                </div>
            </footer>
        </>
    );
}

export default HomeFaqAndCtaSection;
