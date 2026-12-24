import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiMenu, FiX } from "react-icons/fi";

function HomeNavbar() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [scrollProgress, setScrollProgress] = useState(0);

    useEffect(() => {
        const handleScroll = () => {
            const maxScroll = Math.max(
                1,
                document.documentElement.scrollHeight - window.innerHeight
            );
            setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        handleScroll();
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const closeMenu = () => setMobileOpen(false);

    return (
        <>
            <div
                className="lb-home-progress"
                style={{ transform: `scaleX(${scrollProgress})` }}
                aria-hidden="true"
            />
            <header className="lb-home-nav-wrap">
                <nav className="lb-home-nav" aria-label="Điều hướng chính">
                    <a href="#top" className="lb-home-brand" aria-label="LongBio Trang chủ">
                        <span className="lb-home-brand__mark" aria-hidden="true">L</span>
                        <span>LongBio</span>
                    </a>

                    <div className="lb-home-nav__links">
                        <a href="#features">Tính năng</a>
                        <a href="#types">Mẫu Bio</a>
                        <a href="#how">Cách dùng</a>
                        <a href="#faq">FAQ</a>
                    </div>

                    <div className="lb-home-nav__actions">
                        <Link to="/login" className="lb-home-btn lb-home-btn--ghost lb-home-nav__btn">
                            Đăng nhập
                        </Link>
                        <Link to="/register" className="lb-home-btn lb-home-btn--primary lb-home-nav__btn">
                            Đăng ký
                        </Link>
                        <button
                            type="button"
                            className="lb-home-nav__menu-btn"
                            onClick={() => setMobileOpen((prev) => !prev)}
                            aria-expanded={mobileOpen}
                            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
                        >
                            {mobileOpen ? <FiX size={20} /> : <FiMenu size={20} />}
                        </button>
                    </div>
                </nav>

                {mobileOpen && (
                    <div className="lb-home-mobile-menu" role="menu">
                        <a href="#features" onClick={closeMenu}>Tính năng</a>
                        <a href="#types" onClick={closeMenu}>Mẫu Bio</a>
                        <a href="#how" onClick={closeMenu}>Cách dùng</a>
                        <a href="#faq" onClick={closeMenu}>FAQ</a>
                        <div className="lb-home-mobile-menu__ctas">
                            <Link to="/login" className="lb-home-btn lb-home-btn--ghost" onClick={closeMenu}>
                                Đăng nhập
                            </Link>
                            <Link to="/register" className="lb-home-btn lb-home-btn--primary" onClick={closeMenu}>
                                Đăng ký
                            </Link>
                        </div>
                    </div>
                )}
            </header>
        </>
    );
}

export default HomeNavbar;
