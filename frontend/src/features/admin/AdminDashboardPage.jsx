import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiAlertCircle,
    FiBarChart2,
    FiLock,
    FiLogOut,
    FiSearch,
    FiShoppingBag,
    FiUnlock,
    FiUsers
} from "react-icons/fi";
import BrandLogo from "../../components/BrandLogo";
import { useAuth } from "../../hooks/useAuth";
import {
    getAdminOverview,
    getAdminOwners,
    getAdminShops,
    updateOwnerStatus
} from "../../services/adminService";
import "./AdminDashboardPage.css";

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function AdminDashboardPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [activeTab, setActiveTab] = useState("overview");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [searchQuery, setSearchQuery] = useState("");

    const [overview, setOverview] = useState(null);
    const [owners, setOwners] = useState([]);
    const [shops, setShops] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const timerId = window.setTimeout(async () => {
            setIsLoading(true);
            setErrorMessage("");
            try {
                if (activeTab === "overview") {
                    const res = await getAdminOverview({ startDate, endDate }, controller.signal);
                    setOverview(res?.data || null);
                } else if (activeTab === "owners") {
                    const res = await getAdminOwners({ search: searchQuery.trim() }, controller.signal);
                    setOwners(res?.data?.owners || []);
                } else {
                    const res = await getAdminShops({ search: searchQuery.trim() }, controller.signal);
                    setShops(res?.data?.shops || []);
                }
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setErrorMessage(error.response?.data?.message || "Không thể tải dữ liệu quản trị.");
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }, 200);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [activeTab, startDate, endDate, searchQuery]);

    const handleToggleOwner = async (owner) => {
        setBusyId(owner.id);
        setErrorMessage("");
        try {
            const targetActive = !owner.isActive;
            const res = await updateOwnerStatus(owner.id, targetActive);
            const updated = res?.data?.owner;
            if (updated) {
                setOwners((prev) =>
                    prev.map((item) =>
                        item.id === owner.id ? { ...item, isActive: updated.isActive } : item
                    )
                );
            }
        } catch (error) {
            setErrorMessage(
                error.response?.data?.message || "Không thể cập nhật trạng thái tài khoản."
            );
        } finally {
            setBusyId(null);
        }
    };

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    const summary = overview?.summary || {};
    const dailyReports = overview?.dailyReports || [];

    return (
        <div className="adm-page">
            <header className="adm-header">
                <div className="adm-header__left">
                    <BrandLogo />
                    <span className="adm-role-badge">Admin Portal</span>
                </div>
                <div className="adm-header__right">
                    <span className="adm-email">{user?.email}</span>
                    <button type="button" className="adm-logout-btn" onClick={handleLogout}>
                        <FiLogOut />
                        <span>Đăng xuất</span>
                    </button>
                </div>
            </header>

            <main className="adm-main">
                <div className="adm-tabs">
                    <button
                        type="button"
                        className={`adm-tab ${activeTab === "overview" ? "is-active" : ""}`}
                        onClick={() => setActiveTab("overview")}
                    >
                        <FiBarChart2 />
                        <span>Báo cáo &amp; Tổng quan</span>
                    </button>
                    <button
                        type="button"
                        className={`adm-tab ${activeTab === "owners" ? "is-active" : ""}`}
                        onClick={() => setActiveTab("owners")}
                    >
                        <FiUsers />
                        <span>Quản lý Chủ tiệm</span>
                    </button>
                    <button
                        type="button"
                        className={`adm-tab ${activeTab === "shops" ? "is-active" : ""}`}
                        onClick={() => setActiveTab("shops")}
                    >
                        <FiShoppingBag />
                        <span>Quản lý Cửa hàng</span>
                    </button>
                </div>

                {errorMessage && (
                    <div className="dash-error-banner" role="alert">
                        <div className="dash-error-banner__msg">
                            <FiAlertCircle />
                            <span>{errorMessage}</span>
                        </div>
                    </div>
                )}

                {activeTab === "overview" && (
                    <>
                        <div className="adm-date-filters">
                            <label>
                                <span>Từ ngày</span>
                                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                            </label>
                            <label>
                                <span>Đến ngày</span>
                                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                            </label>
                            {(startDate || endDate) && (
                                <button
                                    type="button"
                                    className="bk-clear-date"
                                    onClick={() => {
                                        setStartDate("");
                                        setEndDate("");
                                    }}
                                >
                                    Xóa lọc
                                </button>
                            )}
                        </div>

                        <div className="adm-stat-grid">
                            <div className="adm-stat-card">
                                <span>Tổng chủ tiệm</span>
                                <strong>{summary.totalOwners ?? 0}</strong>
                            </div>
                            <div className="adm-stat-card">
                                <span>Chủ tiệm đang hoạt động</span>
                                <strong>{summary.activeOwners ?? 0}</strong>
                            </div>
                            <div className="adm-stat-card">
                                <span>Tổng cửa hàng (Profiles)</span>
                                <strong>{summary.totalShops ?? 0}</strong>
                            </div>
                            <div className="adm-stat-card">
                                <span>Tổng lịch hẹn</span>
                                <strong>{summary.totalBookings ?? 0}</strong>
                            </div>
                            <div className="adm-stat-card">
                                <span>Doanh thu hoàn thành</span>
                                <strong>{formatCurrencyVND(summary.totalRevenue ?? 0)}</strong>
                            </div>
                        </div>

                        <section className="dash-card">
                            <h2 className="dash-card__title" style={{ marginBottom: "14px" }}>
                                Báo cáo theo ngày (14 ngày gần nhất)
                            </h2>
                            {isLoading ? (
                                <p>Đang tải...</p>
                            ) : dailyReports.length === 0 ? (
                                <p className="pub-muted">Chưa có dữ liệu lịch hẹn trong khoảng thời gian này.</p>
                            ) : (
                                <div className="adm-table-wrap">
                                    <table className="adm-table">
                                        <thead>
                                            <tr>
                                                <th>Ngày</th>
                                                <th>Số lịch hẹn</th>
                                                <th>Doanh thu hoàn thành</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {dailyReports.map((row) => (
                                                <tr key={row.date}>
                                                    <td>{row.date}</td>
                                                    <td>{row.bookingsCount}</td>
                                                    <td>{formatCurrencyVND(row.revenue)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </>
                )}

                {(activeTab === "owners" || activeTab === "shops") && (
                    <>
                        <div className="svc-search-box" style={{ maxWidth: "400px" }}>
                            <FiSearch />
                            <input
                                type="text"
                                placeholder="Tìm theo email, tên chủ tiệm hoặc tên tiệm..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <section className="dash-card">
                            {isLoading ? (
                                <p>Đang tải...</p>
                            ) : activeTab === "owners" ? (
                                owners.length === 0 ? (
                                    <p className="pub-muted">Không có chủ tiệm nào.</p>
                                ) : (
                                    <div className="adm-table-wrap">
                                        <table className="adm-table">
                                            <thead>
                                                <tr>
                                                    <th>Họ tên</th>
                                                    <th>Email</th>
                                                    <th>Cửa hàng</th>
                                                    <th>Trạng thái</th>
                                                    <th>Thao tác</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {owners.map((owner) => (
                                                    <tr key={owner.id}>
                                                        <td>{owner.fullName}</td>
                                                        <td>{owner.email}</td>
                                                        <td>{owner.shopName || "Chưa tạo Profile"}</td>
                                                        <td>
                                                            <span
                                                                className={`status-badge ${
                                                                    owner.isActive
                                                                        ? "status-badge--completed"
                                                                        : "status-badge--cancelled"
                                                                }`}
                                                            >
                                                                {owner.isActive ? "Hoạt động" : "Đã khóa"}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="svc-icon-btn"
                                                                onClick={() => handleToggleOwner(owner)}
                                                                disabled={busyId === owner.id}
                                                            >
                                                                {owner.isActive ? <FiLock /> : <FiUnlock />}
                                                                <span>{owner.isActive ? "Khóa" : "Mở khóa"}</span>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            ) : shops.length === 0 ? (
                                <p className="pub-muted">Không có cửa hàng nào.</p>
                            ) : (
                                <div className="adm-table-wrap">
                                    <table className="adm-table">
                                        <thead>
                                            <tr>
                                                <th>Tên tiệm</th>
                                                <th>Slug</th>
                                                <th>Chủ sở hữu</th>
                                                <th>Lịch hẹn</th>
                                                <th>Doanh thu</th>
                                                <th>Trang Bio</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {shops.map((shop) => (
                                                <tr key={shop.id}>
                                                    <td>{shop.shopName}</td>
                                                    <td>longbio.vn/{shop.slug}</td>
                                                    <td>{shop.ownerEmail}</td>
                                                    <td>{shop.totalBookings}</td>
                                                    <td>{formatCurrencyVND(shop.totalRevenue)}</td>
                                                    <td>
                                                        <a
                                                            href={`/public/${shop.slug}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="adm-link"
                                                        >
                                                            Mở trang
                                                        </a>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}

export default AdminDashboardPage;
