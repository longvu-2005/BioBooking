import { useEffect, useState } from "react";
import { FiArrowRight, FiX } from "react-icons/fi";
import { HOW_STEPS, INDUSTRY_SAMPLES } from "../homeData";

function HomeTemplatesSection() {
    const [selectedSample, setSelectedSample] = useState(null);
    const [demoActionStatus, setDemoActionStatus] = useState("");

    useEffect(() => {
        if (!selectedSample) return undefined;
        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                setSelectedSample(null);
                setDemoActionStatus("");
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [selectedSample]);

    return (
        <>
            {/* Section 3: LongBio dành cho ai? */}
            <section id="types" className="lb-home-section">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">LongBio dành cho ai?</h2>
                    <p className="lb-home-lead">
                        Bất kỳ cá nhân hay cửa hàng nào cần một trang giới thiệu chuyên nghiệp. Nhấn
                        vào từng mẫu để xem trải nghiệm Bio minh họa (dữ liệu mẫu).
                    </p>

                    <div className="lb-home-rail" tabIndex={0} aria-label="Danh sách mẫu Bio theo ngành nghề">
                        {INDUSTRY_SAMPLES.map((sample) => (
                            <article
                                key={sample.key}
                                className="lb-home-biz"
                                style={{ "--biz-accent": sample.accent }}
                            >
                                <div className="lb-home-biz__head">
                                    <span className="lb-home-biz__tag">Mẫu Bio</span>
                                    <h3>{sample.category}</h3>
                                </div>
                                <p className="lb-home-biz__summary">{sample.summary}</p>
                                <button
                                    type="button"
                                    className="lb-home-biz__btn"
                                    onClick={() => {
                                        setSelectedSample(sample);
                                        setDemoActionStatus("");
                                    }}
                                >
                                    <span>Xem Bio {sample.shopName}</span>
                                    <FiArrowRight />
                                </button>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Section 4: Cách tạo Bio (5 bước) */}
            <section id="how" className="lb-home-section">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">Từ ý tưởng đến trang Bio chuyên nghiệp.</h2>
                    <p className="lb-home-lead">
                        Chỉ 5 bước đơn giản để đưa thương hiệu của bạn lên một đường link gọn gàng.
                    </p>

                    <ol className="lb-home-how-grid">
                        {HOW_STEPS.map((item) => (
                            <li key={item.step} className="lb-home-panel lb-home-how-card">
                                <span className="lb-home-how-card__num">{item.step}</span>
                                <h3>{item.title}</h3>
                                <p>{item.desc}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* Sample Bio Preview Modal (Demo Data Clearly Labeled) */}
            {selectedSample && (
                <div
                    className="lb-home-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="lb-sample-modal-title"
                    onClick={() => setSelectedSample(null)}
                >
                    <div
                        className="lb-home-sample-modal"
                        style={{ "--biz-accent": selectedSample.accent }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="lb-home-sample-modal__top">
                            <span className="lb-home-sample-modal__badge">
                                Bio mẫu · Dữ liệu minh họa
                            </span>
                            <button
                                type="button"
                                className="lb-home-sample-modal__close"
                                onClick={() => setSelectedSample(null)}
                                aria-label="Đóng bản xem trước"
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        <div className="lb-home-sample-modal__cover" />
                        <div className="lb-home-sample-modal__avatar">
                            {selectedSample.shopName.charAt(0)}
                        </div>
                        <h3 id="lb-sample-modal-title" className="lb-home-sample-modal__name">
                            {selectedSample.shopName}
                        </h3>
                        <p className="lb-home-sample-modal__tagline">{selectedSample.tagline}</p>
                        <p className="lb-home-sample-modal__about">{selectedSample.about}</p>

                        <h4 className="lb-home-sample-modal__subhead">Hình ảnh minh họa</h4>
                        <div className="lb-home-sample-modal__gallery" aria-hidden="true">
                            <i /><i /><i />
                        </div>

                        <h4 className="lb-home-sample-modal__subhead">{selectedSample.sectionTitle}</h4>
                        <div className="lb-home-sample-modal__list">
                            {selectedSample.items.map((item) => (
                                <div key={item.name} className="lb-home-sample-modal__item">
                                    <span>{item.name}</span>
                                    <b>{item.price}</b>
                                </div>
                            ))}
                        </div>

                        <h4 className="lb-home-sample-modal__subhead">Ghé thăm</h4>
                        <div className="lb-home-sample-modal__list">
                            <div className="lb-home-sample-modal__item">
                                <span>Giờ mở cửa</span>
                                <b>09:00 – 21:00</b>
                            </div>
                            <div className="lb-home-sample-modal__item">
                                <span>Địa chỉ</span>
                                <b>12 Đường Mẫu, TP.HCM</b>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="lb-home-btn lb-home-btn--primary lb-home-sample-modal__cta"
                            onClick={() =>
                                setDemoActionStatus(
                                    "Đây là trang Bio mẫu minh họa — chưa gửi dữ liệu đến hệ thống."
                                )
                            }
                        >
                            {selectedSample.cta}
                        </button>
                        {demoActionStatus && (
                            <p className="lb-home-sample-modal__status" role="status">
                                {demoActionStatus}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

export default HomeTemplatesSection;
