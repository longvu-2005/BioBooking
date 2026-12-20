import { FiArrowDown, FiArrowUp, FiEdit2, FiImage, FiPlus, FiSearch, FiStar, FiTrash2 } from "react-icons/fi";

const PAGE_SIZE = 12;

const STATUS_LABELS = {
    available: "Đang bán",
    sold_out: "Tạm hết",
    hidden: "Đang ẩn"
};

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function MenuItemManagement({
    items = [],
    categories = [],
    searchQuery = "",
    selectedCategoryId = "all",
    selectedStatus = "all",
    currentPage = 1,
    isBusy = false,
    onSearchChange,
    onCategoryFilterChange,
    onStatusFilterChange,
    onPageChange,
    onCreateClick,
    onEditClick,
    onDeleteClick,
    onAvailabilityChange,
    onMoveItem
}) {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startIdx = (safePage - 1) * PAGE_SIZE;
    const pagedItems = items.slice(startIdx, startIdx + PAGE_SIZE);
    const canReorder = selectedCategoryId === "all" && selectedStatus === "all" && !searchQuery.trim();

    return (
        <section className="dash-card">
            <div className="menu-toolbar">
                <div className="menu-filters">
                    <div className="menu-search-box">
                        <FiSearch />
                        <input
                            type="search"
                            placeholder="Tìm kiếm theo tên món..."
                            value={searchQuery}
                            onChange={(e) => onSearchChange(e.target.value)}
                            aria-label="Tìm kiếm món"
                        />
                    </div>

                    <select
                        className="menu-select"
                        value={selectedCategoryId}
                        onChange={(e) => onCategoryFilterChange(e.target.value)}
                        aria-label="Lọc theo danh mục"
                    >
                        <option value="all">Tất cả danh mục</option>
                        <option value="uncategorized">Chưa phân loại</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.name}
                            </option>
                        ))}
                    </select>

                    <select
                        className="menu-select"
                        value={selectedStatus}
                        onChange={(e) => onStatusFilterChange(e.target.value)}
                        aria-label="Lọc theo trạng thái"
                    >
                        <option value="all">Tất cả trạng thái</option>
                        <option value="available">Đang bán</option>
                        <option value="sold_out">Tạm hết</option>
                        <option value="hidden">Đang ẩn</option>
                    </select>
                </div>

                <button
                    type="button"
                    className="dash-btn dash-btn--primary"
                    onClick={onCreateClick}
                    disabled={isBusy}
                >
                    <FiPlus /> Thêm món mới
                </button>
            </div>

            {pagedItems.length === 0 ? (
                <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                    <p>Không có món ăn/đồ uống nào phù hợp bộ lọc hiện tại.</p>
                </div>
            ) : (
                <div className="menu-items-grid" style={{ marginTop: "1rem" }}>
                    {pagedItems.map((item, idx) => {
                        const globalIdx = startIdx + idx;
                        return (
                            <article key={item.id} className="menu-item-card">
                                <div>
                                    <div className="menu-item-card__head">
                                        {item.imageUrl ? (
                                            <img
                                                src={item.imageUrl}
                                                alt={item.name}
                                                className="menu-item-thumb"
                                            />
                                        ) : (
                                            <div className="menu-item-thumb" aria-hidden="true">
                                                <FiImage size={24} />
                                            </div>
                                        )}

                                        <div className="menu-item-info">
                                            <div className="menu-item-title-row">
                                                <h4 className="menu-item-name">{item.name}</h4>
                                                {item.isFeatured && (
                                                    <span className="menu-badge menu-badge--featured">
                                                        <FiStar /> Nổi bật
                                                    </span>
                                                )}
                                            </div>
                                            <p className="menu-item-price">{formatCurrencyVND(item.price)}</p>
                                            <div className="menu-item-cat">
                                                {item.categoryName || "Chưa phân loại"}
                                            </div>
                                        </div>
                                    </div>

                                    {item.description && (
                                        <p className="menu-item-desc" style={{ marginTop: "0.55rem" }}>
                                            {item.description}
                                        </p>
                                    )}
                                </div>

                                <div className="menu-item-footer">
                                    <select
                                        className={`menu-select menu-badge menu-badge--${item.availabilityStatus}`}
                                        value={item.availabilityStatus}
                                        onChange={(e) => onAvailabilityChange(item, e.target.value)}
                                        disabled={isBusy}
                                        aria-label={`Trạng thái ${item.name}`}
                                    >
                                        {Object.entries(STATUS_LABELS).map(([val, label]) => (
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
                                                    onClick={() => onMoveItem(globalIdx, -1)}
                                                    disabled={isBusy || globalIdx === 0}
                                                    aria-label={`Di chuyển ${item.name} lên`}
                                                >
                                                    <FiArrowUp />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    onClick={() => onMoveItem(globalIdx, 1)}
                                                    disabled={isBusy || globalIdx === items.length - 1}
                                                    aria-label={`Di chuyển ${item.name} xuống`}
                                                >
                                                    <FiArrowDown />
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() => onEditClick(item)}
                                            disabled={isBusy}
                                            aria-label={`Sửa ${item.name}`}
                                        >
                                            <FiEdit2 />
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() => onDeleteClick(item)}
                                            disabled={isBusy}
                                            aria-label={`Xóa ${item.name}`}
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {totalPages > 1 && (
                <div className="menu-pagination">
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => onPageChange(safePage - 1)}
                        disabled={safePage <= 1}
                    >
                        Trước
                    </button>
                    <span>
                        Trang {safePage} / {totalPages}
                    </span>
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => onPageChange(safePage + 1)}
                        disabled={safePage >= totalPages}
                    >
                        Sau
                    </button>
                </div>
            )}
        </section>
    );
}

export default MenuItemManagement;
