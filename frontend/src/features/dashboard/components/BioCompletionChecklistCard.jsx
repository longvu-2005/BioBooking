import { useState } from "react";
import { Link } from "react-router-dom";
import { FiCheckCircle, FiCircle, FiExternalLink, FiX } from "react-icons/fi";
import { getBioCompletionSteps } from "./bioCompletionUtils";

const DISMISS_KEY_PREFIX = "longbio_hide_bio_checklist_";

function BioCompletionChecklistCard({ profile }) {
    const profileId = profile?.id;
    const [dismissedProfileId, setDismissedProfileId] = useState(() => {
        if (!profileId || typeof window === "undefined") return null;
        try {
            return localStorage.getItem(`${DISMISS_KEY_PREFIX}${profileId}`) === "1"
                ? profileId
                : null;
        } catch {
            return null;
        }
    });

    if (!profile || dismissedProfileId === profileId) {
        return null;
    }

    const steps = getBioCompletionSteps(profile);
    if (steps.length === 0) {
        return null;
    }

    const handleDismiss = () => {
        setDismissedProfileId(profileId);
        if (profileId && typeof window !== "undefined") {
            try {
                localStorage.setItem(`${DISMISS_KEY_PREFIX}${profileId}`, "1");
            } catch {
                // Ignore storage errors
            }
        }
    };

    return (
        <section className="dash-card bio-checklist-card" aria-label="Gợi ý hoàn thiện Bio">
            <div className="dash-card__header">
                <div>
                    <h2 className="dash-card__title">Hoàn thiện trang Bio của bạn</h2>
                    <p className="bio-checklist-card__subtitle">
                        Các bước gợi ý tùy chọn — bạn có thể bỏ qua hoặc thực hiện bất cứ lúc nào.
                    </p>
                </div>
                <button
                    type="button"
                    className="bio-checklist-card__dismiss"
                    onClick={handleDismiss}
                    aria-label="Ẩn gợi ý hoàn thiện Bio"
                >
                    <FiX size={15} />
                    <span>Ẩn gợi ý</span>
                </button>
            </div>

            <div className="bio-checklist-grid">
                {steps.map((step) => (
                    <div
                        key={step.id}
                        className={`bio-checklist-item ${step.completed ? "is-done" : ""}`}
                    >
                        <div className="bio-checklist-item__icon">
                            {step.completed ? <FiCheckCircle size={18} /> : <FiCircle size={18} />}
                        </div>
                        <div className="bio-checklist-item__body">
                            <strong>{step.title}</strong>
                            <span>{step.description}</span>
                        </div>
                        {step.href ? (
                            <a
                                href={step.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bio-checklist-item__action"
                            >
                                {step.cta}
                                <FiExternalLink size={13} />
                            </a>
                        ) : (
                            <Link to={step.to} className="bio-checklist-item__action">
                                {step.cta}
                            </Link>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}

export default BioCompletionChecklistCard;
