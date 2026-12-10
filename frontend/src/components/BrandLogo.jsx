import "./BrandLogo.css";

function BrandLogo() {
    return (
        <div className="brand-logo">
            <span className="brand-logo__mark" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
                    <path
                        d="M7 5.5C7 4.67157 7.67157 4 8.5 4H10.2C10.8 4 11.35 4.34 11.62 4.88L12.6 6.85C12.82 7.29 13.27 7.57 13.76 7.57H16.5C17.33 7.57 18 8.24 18 9.07C18 9.9 17.33 10.57 16.5 10.57H13.2V17.5C13.2 18.05 13.65 18.5 14.2 18.5H20.5C21.33 18.5 22 19.17 22 20V21.5C22 22.88 20.88 24 19.5 24H9.5C8.12 24 7 22.88 7 21.5V5.5Z"
                        fill="url(#longbio-logo-grad)"
                    />
                    <circle cx="10.2" cy="9.2" r="1.1" fill="#ffffff" />
                    <defs>
                        <linearGradient id="longbio-logo-grad" x1="7" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse">
                            <stop stopColor="#6D28D9" />
                            <stop offset="1" stopColor="#7C3AED" />
                        </linearGradient>
                    </defs>
                </svg>
            </span>
            <span className="brand-logo__name">LongBio</span>
        </div>
    );
}

export default BrandLogo;
