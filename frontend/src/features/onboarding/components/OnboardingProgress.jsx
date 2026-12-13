const STEPS = [
    { number: 1, label: "Business Info" },
    { number: 2, label: "Contact Info" },
    { number: 3, label: "Brand Identity" }
];

function OnboardingProgress({ currentStep }) {
    const progressPercent = ((currentStep - 1) / (STEPS.length - 1)) * 100;

    return (
        <div className="onboarding-progress" aria-label="Onboarding progress">
            <div className="onboarding-progress__track">
                <div
                    className="onboarding-progress__fill"
                    style={{ width: `${progressPercent}%` }}
                />
            </div>

            <div className="onboarding-progress__steps">
                {STEPS.map((step) => {
                    const isCompleted = step.number < currentStep;
                    const isActive = step.number === currentStep;
                    return (
                        <div
                            key={step.number}
                            className={`onboarding-step-item ${isActive ? "is-active" : ""} ${
                                isCompleted ? "is-completed" : ""
                            }`}
                        >
                            <span className="onboarding-step-item__badge">
                                {isCompleted ? "✓" : step.number}
                            </span>
                            <span className="onboarding-step-item__label">{step.label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default OnboardingProgress;
