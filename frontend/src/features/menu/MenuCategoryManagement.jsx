import { FiArrowDown, FiArrowUp, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";

function MenuCategoryManagement({
    categories = [],
    isBusy = false,
    onCreateClick,
    onEditClick,
    onToggleStatus,
    onDeleteClick,
    onMoveCategory
}) {
    return (
        <section className="dash-card">
            <div className="menu-toolbar">
                <div>
                    <h3 style={{ margin: 0 }}>Danh mục thực đơn</h3>
                    <p className="menu-mgmt-sub">
                        Sắp xếp thứ tự, bật/tắt hiển thị và quản lý nhóm món ăn / đồ uống.
                    </p>
                </div>
                <button
                    type="button"
                    className="dash-btn dash-btn--primary"
                    onClick={onCreateClick}
                    disabled={isBusy}
                >
                    <FiPlus /> Thêm danh mục
                </button>
            </div>

            {categories.length === 0 ? (
                <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                    <p>Chưa có danh mục nào. Hãy tạo danh mục đầu tiên cho thực đơn.</p>
                </div>
            ) : (
                <div className="menu-cat-list" style={{ marginTop: "1rem" }}>
                    {categories.map((cat, idx) => (
                        <div key={cat.id} className="menu-cat-row">
                            <div className="menu-cat-meta">
                                <div className="menu-item-title-row">
                                    <h4>{cat.name}</h4>
                                    <span
                                        className={`menu-badge ${
                                            cat.isActive ? "menu-badge--available" : "menu-badge--hidden"
                                        }`}
                                    >
                                        {cat.isActive ? "Đang bật" : "Đang ẩn"}
                                    </span>
                                    <span className="menu-badge menu-badge--hidden">
                                        {cat.itemCount ?? 0} món
                                    </span>
                                </div>
                                {cat.description && <p>{cat.description}</p>}
                            </div>

                            <div className="menu-item-actions">
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => onMoveCategory(idx, -1)}
                                    disabled={isBusy || idx === 0}
                                    aria-label={`Di chuyển ${cat.name} lên`}
                                >
                                    <FiArrowUp />
                                </button>
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => onMoveCategory(idx, 1)}
                                    disabled={isBusy || idx === categories.length - 1}
                                    aria-label={`Di chuyển ${cat.name} xuống`}
                                >
                                    <FiArrowDown />
                                </button>
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => onToggleStatus(cat)}
                                    disabled={isBusy}
                                >
                                    {cat.isActive ? "Tắt" : "Bật"}
                                </button>
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => onEditClick(cat)}
                                    disabled={isBusy}
                                    aria-label={`Sửa ${cat.name}`}
                                >
                                    <FiEdit2 />
                                </button>
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => onDeleteClick(cat)}
                                    disabled={isBusy}
                                    aria-label={`Xóa ${cat.name}`}
                                >
                                    <FiTrash2 />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default MenuCategoryManagement;
