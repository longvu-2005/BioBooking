import { Link } from "react-router-dom";
import { FiArrowLeft, FiClock } from "react-icons/fi";

function ComingSoonPage({ title, description }) {
    return (
        <div className="coming-soon-wrap">
            <section className="dash-card coming-soon-card">
                <span className="coming-soon-badge">Sắp ra mắt</span>
                <div className="coming-soon-icon">
                    <FiClock />
                </div>
                <h2 className="coming-soon-title">{title}</h2>
                <p className="coming-soon-desc">{description}</p>
                <Link to="/dashboard" className="dash-btn dash-btn--primary coming-soon-btn">
                    <FiArrowLeft />
                    <span>Quay lại Tổng quan</span>
                </Link>
            </section>
        </div>
    );
}

export default ComingSoonPage;
