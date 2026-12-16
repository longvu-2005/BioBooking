import { useCallback, useEffect, useState } from "react";
import {
    FiAlertCircle,
    FiClock,
    FiEdit2,
    FiPlus,
    FiRefreshCw,
    FiScissors,
    FiSearch,
    FiToggleLeft,
    FiToggleRight,
    FiTrash2,
    FiX
} from "react-icons/fi";
import {
    createService,
    deleteService,
    getServices,
    toggleServiceStatus,
    updateService
} from "../../services/serviceService";
import "./ServicesPage.css";

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

const INITIAL_FORM = {
    name: "",
    description: "",
    price: "",
    durationMinutes: "60",
    imageUrl: "",
    isActive: true
};

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

function ServicesPage() {
    const [services, setServices] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [reloadKey, setReloadKey] = useState(0);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingService, setEditingService] = useState(null);
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [fieldErrors, setFieldErrors] = useState({});
    const [modalError, setModalError] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        const timerId = window.setTimeout(async () => {
            try {
                const res = await getServices(
                    { search: searchQuery.trim(), status: statusFilter },
                    controller.signal
                );
                setServices(res?.data?.services || []);
                setErrorMessage("");
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setErrorMessage(error.response?.data?.message || "Không thể tải danh sách dịch vụ.");
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }, 250);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [searchQuery, statusFilter, reloadKey]);

    const handleRetry = useCallback(() => {
        setIsLoading(true);
        setErrorMessage("");
        setReloadKey((prev) => prev + 1);
    }, []);

    const openCreateModal = () => {
        setEditingService(null);
        setFormData(INITIAL_FORM);
        setFieldErrors({});
        setModalError("");
        setIsModalOpen(true);
    };

    const openEditModal = (svc) => {
        setEditingService(svc);
        setFormData({
            name: svc.name || "",
            description: svc.description || "",
            price: String(svc.price ?? ""),
            durationMinutes: String(svc.durationMinutes ?? "60"),
            imageUrl: svc.imageUrl || "",
            isActive: Boolean(svc.isActive)
        });
        setFieldErrors({});
        setModalError("");
        setIsModalOpen(true);
    };

    const validateForm = () => {
        const errors = {};
        if (!formData.name.trim()) {
            errors.name = "Tên dịch vụ là bắt buộc.";
        } else if (formData.name.trim().length > 200) {
            errors.name = "Tên dịch vụ tối đa 200 ký tự.";
        }

        const priceNum = Number(formData.price);
        if (formData.price === "" || !Number.isInteger(priceNum) || priceNum < 0) {
            errors.price = "Giá phải là số nguyên >= 0.";
        }

        const durNum = Number(formData.durationMinutes);
        if (formData.durationMinutes === "" || !Number.isInteger(durNum) || durNum <= 0) {
            errors.durationMinutes = "Thời lượng phải là số nguyên > 0 (phút).";
        }

        if (formData.description.trim().length > 1000) {
            errors.description = "Mô tả tối đa 1000 ký tự.";
        }

        if (formData.imageUrl.trim() && (!isValidHttpUrl(formData.imageUrl.trim()) || formData.imageUrl.trim().length > 500)) {
            errors.imageUrl = "Image URL phải là http/https hợp lệ (tối đa 500 ký tự).";
        }

        return errors;
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (isSaving) return;

        setModalError("");
        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                name: formData.name.trim(),
                description: formData.description.trim(),
                price: Number(formData.price),
                durationMinutes: Number(formData.durationMinutes),
                imageUrl: formData.imageUrl.trim(),
                isActive: formData.isActive
            };

            if (editingService) {
                await updateService(editingService.id, payload);
            } else {
                await createService(payload);
            }

            setIsModalOpen(false);
            setReloadKey((prev) => prev + 1);
        } catch (error) {
            const resData = error.response?.data;
            const msg = resData?.message || "Không thể lưu dịch vụ.";
            if (resData?.field) {
                setFieldErrors((prev) => ({ ...prev, [resData.field]: msg }));
            }
            setModalError(msg);
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggle = async (svc) => {
        setBusyId(svc.id);
        setErrorMessage("");
        try {
            const res = await toggleServiceStatus(svc.id);
            const updated = res?.data?.service;
            if (updated) {
                setServices((prev) => prev.map((item) => (item.id === svc.id ? updated : item)));
            }
        } catch (error) {
            setErrorMessage(error.response?.data?.message || "Không thể đổi trạng thái dịch vụ.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (svc) => {
        if (!window.confirm(`Bạn có chắc muốn xóa dịch vụ "${svc.name}"?`)) {
            return;
        }
        setBusyId(svc.id);
        setErrorMessage("");
        try {
            await deleteService(svc.id);
            setServices((prev) => prev.filter((item) => item.id !== svc.id));
        } catch (error) {
            setErrorMessage(error.response?.data?.message || "Không thể xóa dịch vụ.");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="svc-page">
            <div className="svc-toolbar">
                <div className="svc-filters">
                    <div className="svc-search-box">
                        <FiSearch />
                        <input
                            type="text"
                            placeholder="Tìm kiếm dịch vụ..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <select
                        className="svc-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Lọc trạng thái"
                    >
                        <option value="all">Tất cả trạng thái</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="inactive">Đang tạm ẩn</option>
                    </select>
                </div>

                <button type="button" className="dash-btn dash-btn--primary" onClick={openCreateModal}>
                    <FiPlus />
                    <span>Thêm dịch vụ</span>
                </button>
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button type="button" className="dash-btn dash-btn--secondary dash-btn--sm" onClick={handleRetry}>
                        <FiRefreshCw />
                        <span>Thử lại</span>
                    </button>
                </div>
            )}

            <section className="dash-card">
                {isLoading ? (
                    <div className="recent-skeleton">
                        {[1, 2, 3].map((r) => (
                            <div key={r} className="skeleton-line skeleton-line--row" />
                        ))}
                    </div>
                ) : services.length === 0 ? (
                    <div className="dash-empty-state">
                        <span className="dash-empty-state__icon">
                            <FiScissors />
                        </span>
                        <p className="dash-empty-state__title">Chưa có dịch vụ nào</p>
                        <p className="dash-empty-state__desc">
                            Hãy thêm dịch vụ đầu tiên để khách hàng có thể xem bảng giá và đặt lịch hẹn.
                        </p>
                    </div>
                ) : (
                    <div className="svc-grid">
                        {services.map((svc) => (
                            <article key={svc.id} className={`svc-item ${!svc.isActive ? "is-inactive" : ""}`}>
                                <div className="svc-item__top">
                                    <div>
                                        <h3 className="svc-item__name">{svc.name}</h3>
                                        <div className="svc-item__meta">
                                            <span className="svc-item__price">{formatCurrencyVND(svc.price)}</span>
                                            <span className="svc-item__dur">
                                                <FiClock /> {svc.durationMinutes} phút
                                            </span>
                                        </div>
                                    </div>
                                    <span className={`status-badge ${svc.isActive ? "status-badge--completed" : "status-badge--cancelled"}`}>
                                        {svc.isActive ? "Đang bật" : "Tạm ẩn"}
                                    </span>
                                </div>

                                {svc.description && <p className="svc-item__desc">{svc.description}</p>}

                                <div className="svc-item__actions">
                                    <button
                                        type="button"
                                        className="svc-icon-btn"
                                        onClick={() => openEditModal(svc)}
                                        disabled={busyId === svc.id}
                                        title="Chỉnh sửa"
                                    >
                                        <FiEdit2 />
                                        <span>Sửa</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="svc-icon-btn"
                                        onClick={() => handleToggle(svc)}
                                        disabled={busyId === svc.id}
                                        title={svc.isActive ? "Tạm ẩn" : "Bật lại"}
                                    >
                                        {svc.isActive ? <FiToggleRight /> : <FiToggleLeft />}
                                        <span>{svc.isActive ? "Ẩn" : "Bật"}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="svc-icon-btn svc-icon-btn--danger"
                                        onClick={() => handleDelete(svc)}
                                        disabled={busyId === svc.id}
                                        title="Xóa"
                                    >
                                        <FiTrash2 />
                                        <span>Xóa</span>
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {isModalOpen && (
                <div className="dash-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setIsModalOpen(false)}>
                    <div className="dash-modal svc-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="dash-modal__header">
                            <h2 className="dash-modal__title">
                                {editingService ? "Cập nhật dịch vụ" : "Thêm dịch vụ mới"}
                            </h2>
                            <button type="button" className="dash-modal__close" onClick={() => setIsModalOpen(false)}>
                                <FiX />
                            </button>
                        </div>

                        {modalError && (
                            <div className="dash-error-banner" role="alert" style={{ marginBottom: "14px" }}>
                                <div className="dash-error-banner__msg">
                                    <FiAlertCircle />
                                    <span>{modalError}</span>
                                </div>
                            </div>
                        )}

                        <form className="svc-form" onSubmit={handleSave} noValidate>
                            <div className="svc-field">
                                <label htmlFor="svc-name">Tên dịch vụ *</label>
                                <input
                                    id="svc-name"
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => {
                                        setFormData((p) => ({ ...p, name: e.target.value }));
                                        setFieldErrors((p) => ({ ...p, name: "" }));
                                    }}
                                    placeholder="Ví dụ: Sơn Gel Cao Cấp"
                                    disabled={isSaving}
                                />
                                {fieldErrors.name && <p className="svc-err">{fieldErrors.name}</p>}
                            </div>

                            <div className="svc-two-cols">
                                <div className="svc-field">
                                    <label htmlFor="svc-price">Giá (VND) *</label>
                                    <input
                                        id="svc-price"
                                        type="number"
                                        min="0"
                                        value={formData.price}
                                        onChange={(e) => {
                                            setFormData((p) => ({ ...p, price: e.target.value }));
                                            setFieldErrors((p) => ({ ...p, price: "" }));
                                        }}
                                        placeholder="200000"
                                        disabled={isSaving}
                                    />
                                    {fieldErrors.price && <p className="svc-err">{fieldErrors.price}</p>}
                                </div>

                                <div className="svc-field">
                                    <label htmlFor="svc-dur">Thời lượng (phút) *</label>
                                    <input
                                        id="svc-dur"
                                        type="number"
                                        min="1"
                                        value={formData.durationMinutes}
                                        onChange={(e) => {
                                            setFormData((p) => ({ ...p, durationMinutes: e.target.value }));
                                            setFieldErrors((p) => ({ ...p, durationMinutes: "" }));
                                        }}
                                        placeholder="60"
                                        disabled={isSaving}
                                    />
                                    {fieldErrors.durationMinutes && <p className="svc-err">{fieldErrors.durationMinutes}</p>}
                                </div>
                            </div>

                            <div className="svc-field">
                                <label htmlFor="svc-desc">Mô tả</label>
                                <textarea
                                    id="svc-desc"
                                    rows={3}
                                    value={formData.description}
                                    onChange={(e) => {
                                        setFormData((p) => ({ ...p, description: e.target.value }));
                                        setFieldErrors((p) => ({ ...p, description: "" }));
                                    }}
                                    placeholder="Mô tả chi tiết dịch vụ..."
                                    disabled={isSaving}
                                />
                                {fieldErrors.description && <p className="svc-err">{fieldErrors.description}</p>}
                            </div>

                            <div className="svc-field">
                                <label htmlFor="svc-img">Image URL</label>
                                <input
                                    id="svc-img"
                                    type="url"
                                    value={formData.imageUrl}
                                    onChange={(e) => {
                                        setFormData((p) => ({ ...p, imageUrl: e.target.value }));
                                        setFieldErrors((p) => ({ ...p, imageUrl: "" }));
                                    }}
                                    placeholder="https://example.com/service.jpg"
                                    disabled={isSaving}
                                />
                                {fieldErrors.imageUrl && <p className="svc-err">{fieldErrors.imageUrl}</p>}
                            </div>

                            <label className="svc-checkbox-row">
                                <input
                                    type="checkbox"
                                    checked={formData.isActive}
                                    onChange={(e) => setFormData((p) => ({ ...p, isActive: e.target.checked }))}
                                    disabled={isSaving}
                                />
                                <span>Hiển thị dịch vụ trên trang đặt lịch</span>
                            </label>

                            <div className="svc-modal-actions">
                                <button
                                    type="button"
                                    className="dash-btn dash-btn--secondary"
                                    onClick={() => setIsModalOpen(false)}
                                    disabled={isSaving}
                                >
                                    Hủy
                                </button>
                                <button type="submit" className="dash-btn dash-btn--primary" disabled={isSaving}>
                                    {isSaving ? "Đang lưu..." : editingService ? "Lưu thay đổi" : "Tạo dịch vụ"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ServicesPage;
