function ContactInformationStep({ formData, fieldErrors, onFieldChange, isSubmitting }) {
    return (
        <div className="onboarding-step-fields">
            <div className="onboarding-field">
                <label htmlFor="onb-address" className="onboarding-label">
                    Address <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.address ? "is-error" : ""}`}>
                    <input
                        id="onb-address"
                        type="text"
                        className="onboarding-input"
                        placeholder="e.g. 123 Nguyen Hue, District 1, HCMC"
                        value={formData.address}
                        onChange={onFieldChange("address")}
                        disabled={isSubmitting}
                        maxLength={500}
                    />
                </div>
                {fieldErrors.address && <p className="onboarding-error">{fieldErrors.address}</p>}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-phone" className="onboarding-label">
                    Phone <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.phone ? "is-error" : ""}`}>
                    <input
                        id="onb-phone"
                        type="tel"
                        className="onboarding-input"
                        placeholder="e.g. 0901234567"
                        value={formData.phone}
                        onChange={onFieldChange("phone")}
                        disabled={isSubmitting}
                        maxLength={20}
                    />
                </div>
                {fieldErrors.phone && <p className="onboarding-error">{fieldErrors.phone}</p>}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-zalo" className="onboarding-label">
                    Zalo URL <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.zaloUrl ? "is-error" : ""}`}>
                    <input
                        id="onb-zalo"
                        type="url"
                        className="onboarding-input"
                        placeholder="https://zalo.me/0901234567"
                        value={formData.zaloUrl}
                        onChange={onFieldChange("zaloUrl")}
                        disabled={isSubmitting}
                        maxLength={500}
                    />
                </div>
                {fieldErrors.zaloUrl && <p className="onboarding-error">{fieldErrors.zaloUrl}</p>}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-facebook" className="onboarding-label">
                    Facebook URL <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.facebookUrl ? "is-error" : ""}`}>
                    <input
                        id="onb-facebook"
                        type="url"
                        className="onboarding-input"
                        placeholder="https://facebook.com/yourpage"
                        value={formData.facebookUrl}
                        onChange={onFieldChange("facebookUrl")}
                        disabled={isSubmitting}
                        maxLength={500}
                    />
                </div>
                {fieldErrors.facebookUrl && <p className="onboarding-error">{fieldErrors.facebookUrl}</p>}
            </div>
        </div>
    );
}

export default ContactInformationStep;
