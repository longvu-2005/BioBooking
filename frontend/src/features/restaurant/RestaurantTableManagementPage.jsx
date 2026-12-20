import { useCallback, useEffect, useMemo, useState } from "react";
import {
    FiAlertCircle,
    FiArrowDown,
    FiArrowUp,
    FiEdit2,
    FiPlus,
    FiRefreshCw,
    FiSearch,
    FiTrash2,
    FiUsers
} from "react-icons/fi";
import {
    createRestaurantTable,
    deleteRestaurantTable,
    listRestaurantTables,
    reorderRestaurantTables,
    updateRestaurantTable,
    updateRestaurantTableStatus
} from "../../services/restaurantService";
import RestaurantTableFormModal from "./RestaurantTableFormModal";
import "./RestaurantManagement.css";

const TABLE_STATUS_LABELS = {
    active: "Đang hoạt động",
    maintenance: "Đang bảo trì",
    inactive: "Ngừng sử dụng"
};

function RestaurantTableManagementPage({ initialOverrides = null }) {
    const [tables, setTables] = useState(initialOverrides?.tables || []);
    const [isLoading, setIsLoading] = useState(
        initialOverrides?.isLoading !== undefined ? initialOverrides.isLoading : true
    );
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [isBusy, setIsBusy] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [areaFilter, setAreaFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");

    const [modalState, setModalState] = useState({
        isOpen: false,
        table: null,
        error: ""
    });

    const loadTables = useCallback(async (signal) => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            const res = await listRestaurantTables(
                { areaName: areaFilter, status: statusFilter, search: searchQuery },
                signal
            );
            if (signal?.aborted) return;
            setTables(res?.data?.tables || []);
        } catch (err) {
            if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
            setErrorMessage(err.response?.data?.message || "Không thể tải danh sách bàn.");
        } finally {
            if (!signal?.aborted) {
                setIsLoading(false);
            }
        }
    }, [areaFilter, statusFilter, searchQuery]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        loadTables(controller.signal);
        return () => controller.abort();
    }, [loadTables, initialOverrides?.skipFetch]);

    const areaOptions = useMemo(() => {
        const set = new Set();
        for (const t of tables) {
            if (t.areaName) set.add(t.areaName);
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [tables]);

    const canReorder = areaFilter === "all" && statusFilter === "all" && !searchQuery.trim();

    const handleSaveTable = async (payload) => {
        setIsBusy(true);
        setModalState((prev) => ({ ...prev, error: "" }));
        try {
            if (modalState.table) {
                await updateRestaurantTable(modalState.table.id, payload);
            } else {
                await createRestaurantTable(payload);
            }
            setModalState({ isOpen: false, table: null, error: "" });
            await loadTables();
        } catch (err) {
            setModalState((prev) => ({
                ...prev,
                error: err.response?.data?.message || "Không thể lưu thông tin bàn."
            }));
        } finally {
            setIsBusy(false);
        }
    };

    const handleStatusChange = async (table, nextStatus) => {
        setIsBusy(true);
        setErrorMessage("");
        try {
            await updateRestaurantTableStatus(table.id, nextStatus);
            await loadTables();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể cập nhật trạng thái bàn.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleDeleteTable = async (table) => {
        if (!window.confirm(`Bạn có chắc muốn xóa bàn "${table.tableCode}"?`)) {
            return;
        }
        setIsBusy(true);
        setErrorMessage("");
        try {
            await deleteRestaurantTable(table.id);
            await loadTables();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể xóa bàn.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleMoveTable = async (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= tables.length) return;
        const reordered = [...tables];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(target, 0, moved);

        setIsBusy(true);
        try {
            const res = await reorderRestaurantTables(reordered.map((t) => t.id));
            setTables(res?.data?.tables || reordered);
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể sắp xếp thứ tự bàn.");
        } finally {
            setIsBusy(false);
        }
    };

    return (
        <div className="rest-page">
            <div className="rest-header">
                <div>
                    <h2 className="rest-title">Quản lý bàn</h2>
                    <p className="rest-sub">
                        Quản lý mã bàn, khu vực, sức chứa và trạng thái hoạt động của từng bàn.
                    </p>
                </div>

                <button
                    type="button"
                    className="dash-btn dash-btn--primary"
                    onClick={() => setModalState({ isOpen: true, table: null, error: "" })}
                    disabled={isBusy}
                >
                    <FiPlus /> Thêm bàn mới
                </button>
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary dash-btn--sm"
                        onClick={() => loadTables()}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

            <section className="dash-card">
                <div className="menu-toolbar">
                    <div className="menu-filters">
                        <div className="menu-search-box">
                            <FiSearch />
                            <input
                                type="search"
                                placeholder="Tìm theo mã hoặc tên bàn..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                aria-label="Tìm kiếm bàn"
                            />
                        </div>

                        <select
                            className="menu-select"
                            value={areaFilter}
                            onChange={(e) => setAreaFilter(e.target.value)}
                            aria-label="Lọc theo khu vực"
                        >
                            <option value="all">Tất cả khu vực</option>
                            {areaOptions.map((area) => (
                                <option key={area} value={area}>
                                    {area}
                                </option>
                            ))}
                        </select>

                        <select
                            className="menu-select"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            aria-label="Lọc theo trạng thái"
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="active">Đang hoạt động</option>
                            <option value="maintenance">Đang bảo trì</option>
                            <option value="inactive">Ngừng sử dụng</option>
                        </select>
                    </div>
                </div>

                {isLoading ? (
                    <p style={{ marginTop: "1rem" }}>Đang tải danh sách bàn...</p>
                ) : tables.length === 0 ? (
                    <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                        <p>Chưa có bàn nào phù hợp bộ lọc hiện tại.</p>
                    </div>
                ) : (
                    <div className="rest-tables-grid" style={{ marginTop: "1rem" }}>
                        {tables.map((table, idx) => (
                            <article key={table.id} className="rest-table-card">
                                <div>
                                    <div className="rest-table-card__head">
                                        <div>
                                            <h3 className="rest-table-code">{table.tableCode}</h3>
                                            {table.tableName && (
                                                <p className="rest-table-name">{table.tableName}</p>
                                            )}
                                        </div>
                                        <span className={`rest-badge rest-badge--${table.status}`}>
                                            {TABLE_STATUS_LABELS[table.status] || table.status}
                                        </span>
                                    </div>

                                    <div className="rest-table-meta" style={{ marginTop: "0.65rem" }}>
                                        <span>
                                            <FiUsers /> {table.capacity} khách
                                        </span>
                                        {table.areaName && <span>· Khu vực: {table.areaName}</span>}
                                        {table.allowCombine && <span>· Cho phép ghép bàn</span>}
                                    </div>
                                </div>

                                <div className="rest-table-footer">
                                    <select
                                        className="menu-select"
                                        value={table.status}
                                        onChange={(e) => handleStatusChange(table, e.target.value)}
                                        disabled={isBusy}
                                        aria-label={`Trạng thái bàn ${table.tableCode}`}
                                    >
                                        {Object.entries(TABLE_STATUS_LABELS).map(([val, label]) => (
                                            <option key={val} value={val}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>

                                    <div className="menu-item-actions">
                                        {canReorder && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    onClick={() => handleMoveTable(idx, -1)}
                                                    disabled={isBusy || idx === 0}
                                                    aria-label={`Di chuyển bàn ${table.tableCode} lên`}
                                                >
                                                    <FiArrowUp />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    onClick={() => handleMoveTable(idx, 1)}
                                                    disabled={isBusy || idx === tables.length - 1}
                                                    aria-label={`Di chuyển bàn ${table.tableCode} xuống`}
                                                >
                                                    <FiArrowDown />
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() =>
                                                setModalState({ isOpen: true, table, error: "" })
                                            }
                                            disabled={isBusy}
                                            aria-label={`Sửa bàn ${table.tableCode}`}
                                        >
                                            <FiEdit2 />
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() => handleDeleteTable(table)}
                                            disabled={isBusy}
                                            aria-label={`Xóa bàn ${table.tableCode}`}
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {modalState.isOpen && (
                <RestaurantTableFormModal
                    key={modalState.table?.id || "new-table"}
                    isOpen={modalState.isOpen}
                    initialTable={modalState.table}
                    isSubmitting={isBusy}
                    errorMessage={modalState.error}
                    onClose={() => setModalState({ isOpen: false, table: null, error: "" })}
                    onSubmit={handleSaveTable}
                />
            )}
        </div>
    );
}

export default RestaurantTableManagementPage;
