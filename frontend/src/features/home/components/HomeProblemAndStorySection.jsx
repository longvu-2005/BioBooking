import { useEffect, useRef, useState } from "react";
import { STORY_STEPS } from "../homeData";

const SCATTERED_PROBLEMS = [
    "Ảnh menu trên Facebook",
    "Giá nằm trong tin nhắn",
    "Video trên TikTok",
    "Số Zalo",
    "Địa chỉ ở bài đăng cũ",
    "Giờ mở cửa không rõ ràng"
];

function HomeProblemAndStorySection() {
    const [activeIndex, setActiveIndex] = useState(0);
    const stepRefs = useRef([]);

    useEffect(() => {
        if (typeof IntersectionObserver === "undefined") return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const idx = Number(entry.target.dataset.stepIndex);
                        if (!Number.isNaN(idx)) {
                            setActiveIndex(idx);
                        }
                    }
                });
            },
            { rootMargin: "-45% 0px -35% 0px" }
        );

        stepRefs.current.forEach((el) => {
            if (el) observer.observe(el);
        });

        return () => observer.disconnect();
    }, []);

    const activeStep = STORY_STEPS[activeIndex] || STORY_STEPS[0];

    return (
        <>
            {/* Section 2: Problem -> Solution */}
            <section id="why" className="lb-home-section lb-home-center">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">Khách đang phải tìm bạn ở quá nhiều nơi.</h2>
                    <p className="lb-home-lead lb-home-lead--center">
                        Menu nằm trong album ảnh, giá nằm trong tin nhắn, địa chỉ nằm ở bài đăng cũ.
                        Khách càng mất công tìm, bạn càng dễ mất đơn.
                    </p>

                    <div className="lb-home-mess">
                        {SCATTERED_PROBLEMS.map((label) => (
                            <span key={label} className="lb-home-mess__chip">
                                {label}
                            </span>
                        ))}
                    </div>

                    <div className="lb-home-one-pill" aria-label="Giải pháp một đường link">
                        longbio.vn/ten-cua-ban
                    </div>
                </div>
            </section>

            {/* Section 2b: One Link. Everything. Scrollytelling */}
            <section id="features" className="lb-home-section lb-home-story">
                <div className="lb-home-container">
                    <h2 className="lb-home-h2">
                        <span className="lb-home-h1__line">One Link.</span>
                        <span className="lb-home-h1__line lb-home-h1__gradient">Everything.</span>
                    </h2>

                    <div className="lb-home-two lb-home-story__grid">
                        <div className="lb-home-story__steps">
                            {STORY_STEPS.map((step, idx) => {
                                const isOn = idx === activeIndex;
                                return (
                                    <button
                                        key={step.id}
                                        type="button"
                                        ref={(el) => {
                                            stepRefs.current[idx] = el;
                                        }}
                                        data-step-index={idx}
                                        className={`lb-home-step ${isOn ? "is-active" : ""}`}
                                        onClick={() => setActiveIndex(idx)}
                                    >
                                        <span className="lb-home-step__num">0{idx + 1}</span>
                                        <h3>{step.title}</h3>
                                        <p className="lb-home-lead">{step.desc}</p>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="lb-home-story__stick">
                            <div className="lb-home-phone lb-home-phone--flat" aria-live="polite">
                                <div className="lb-home-phone__cover" />
                                <div className="lb-home-phone__avatar">AN</div>
                                <div className="lb-home-phone__title">An Nhiên Spa</div>
                                <div className="lb-home-phone__sub">Thư giãn giữa lòng phố</div>

                                <div key={activeStep.id} className="lb-home-phone__screen">
                                    <div className="lb-home-phone__screen-tag">{activeStep.title}</div>
                                    {activeStep.items.map((item) => (
                                        <div key={item.label} className="lb-home-phone__item">
                                            <span>{item.label}</span>
                                            <b>{item.value}</b>
                                        </div>
                                    ))}
                                    {activeStep.showGallery && (
                                        <>
                                            <div className="lb-home-phone__gallery" aria-hidden="true">
                                                <i /><i /><i />
                                            </div>
                                            <div className="lb-home-phone__gallery" aria-hidden="true">
                                                <i /><i /><i />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
}

export default HomeProblemAndStorySection;
