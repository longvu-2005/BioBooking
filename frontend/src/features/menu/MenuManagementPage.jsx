import { useCallback, useEffect, useState } from "react";
import { FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import {
    createMenuCategory,
    createMenuItem,
    deleteMenuCategory,
    deleteMenuItem,
    listMenuCategories,
    listMenuItems,
    reorderMenuCategories,
    reorderMenuItems,
    updateMenuCategory,
    updateMenuCategoryStatus,
    updateMenuItem,
    updateMenuItemAvailability
} from "../../services/menuService";
import MenuCategoryFormModal from "./MenuCategoryFormModal";
import MenuCategoryManagement from "./MenuCategoryManagement";
import MenuItemFormModal from "./MenuItemFormModal";
import MenuItemManagement from "./MenuItemManagement";
import "./MenuManagement.css";

function MenuManagementPage({ initialOverrides = null }) {
    const [activeTab, setActiveTab] = useState(initialOverrides?.activeTab || "items");
    const [categories, setCategories] = useState(initialOverrides?.categories || []);
    const [items, setItems] = useState(initialOverrides?.items || []);
    const [isLoading, setIsLoading] = useState(
        initialOverrides?.isLoading !== undefined ? initialOverrides.isLoading : true
    );
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [isBusy, setIsBusy] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategoryId, setSelectedCategoryId] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);

    const [categoryModalState, setCategoryModalState] = useState({
        isOpen: false,
        category: null,
        error: ""
    });
    const [itemModalState, setItemModalState] = useState({
        isOpen: false,
        item: null,
        error: ""
    });

    const loadAllMenuData = useCallback(async (signal) => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            const [catRes, itemsRes] = await Promise.all([
                listMenuCategories(signal),
                listMenuItems(
                    {
                        categoryId: selectedCategoryId,
                        status: selectedStatus,
                        search: searchQuery
                    },
                    signal
                )
            ]);
            if (signal?.aborted) return;
            setCategories(catRes?.data?.categories || []);
            setItems(itemsRes?.data?.items || []);
        } catch (err) {
            if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
            setErrorMessage(err.response?.data?.message || "Không thể tải dữ liệu thực đơn.");
        } finally {
            if (!signal?.aborted) {
                setIsLoading(false);
            }
        }
    }, [selectedCategoryId, selectedStatus, searchQuery]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        loadAllMenuData(controller.signal);
        return () => controller.abort();
    }, [loadAllMenuData, initialOverrides?.skipFetch]);

    const handleSaveCategory = async (payload) => {
        setIsBusy(true);
        setCategoryModalState((prev) => ({ ...prev, error: "" }));
        try {
            if (categoryModalState.category) {
                await updateMenuCategory(categoryModalState.category.id, payload);
            } else {
                await createMenuCategory(payload);
            }
            setCategoryModalState({ isOpen: false, category: null, error: "" });
            await loadAllMenuData();
        } catch (err) {
            setCategoryModalState((prev) => ({
                ...prev,
                error: err.response?.data?.message || "Không thể lưu danh mục."
            }));
        } finally {
            setIsBusy(false);
        }
    };

    const handleToggleCategoryStatus = async (cat) => {
        setIsBusy(true);
        setErrorMessage("");
        try {
            await updateMenuCategoryStatus(cat.id, !cat.isActive);
            await loadAllMenuData();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể cập nhật trạng thái danh mục.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleDeleteCategory = async (cat) => {
        setIsBusy(true);
        setErrorMessage("");
        try {
            await deleteMenuCategory(cat.id);
            await loadAllMenuData();
        } catch (err) {
            if (err.response?.data?.code === "CATEGORY_HAS_ITEMS") {
                const confirmUnassign = window.confirm(
                    `${err.response.data.message}\nBạn có muốn chuyển các món sang 'Chưa phân loại' và xóa danh mục này không?`
                );
                if (confirmUnassign) {
                    try {
                        await deleteMenuCategory(cat.id, { unassign: true });
                        await loadAllMenuData();
                    } catch (subErr) {
                        setErrorMessage(subErr.response?.data?.message || "Không thể xóa danh mục.");
                    }
                }
            } else {
                setErrorMessage(err.response?.data?.message || "Không thể xóa danh mục.");
            }
        } finally {
            setIsBusy(false);
        }
    };

    const handleMoveCategory = async (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= categories.length) return;
        const reordered = [...categories];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(target, 0, moved);

        setIsBusy(true);
        try {
            const res = await reorderMenuCategories(reordered.map((c) => c.id));
            setCategories(res?.data?.categories || reordered);
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể sắp xếp danh mục.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleSaveItem = async (payload) => {
        setIsBusy(true);
        setItemModalState((prev) => ({ ...prev, error: "" }));
        try {
            if (itemModalState.item) {
                await updateMenuItem(itemModalState.item.id, payload);
            } else {
                await createMenuItem(payload);
            }
            setItemModalState({ isOpen: false, item: null, error: "" });
            await loadAllMenuData();
        } catch (err) {
            setItemModalState((prev) => ({
                ...prev,
                error: err.response?.data?.message || "Không thể lưu món ăn/đồ uống."
            }));
        } finally {
            setIsBusy(false);
        }
    };

    const handleAvailabilityChange = async (item, nextStatus) => {
        setIsBusy(true);
        setErrorMessage("");
        try {
            await updateMenuItemAvailability(item.id, nextStatus);
            await loadAllMenuData();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể cập nhật trạng thái món.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleDeleteItem = async (item) => {
        if (!window.confirm(`Bạn có chắc muốn xóa món "${item.name}"?`)) {
            return;
        }
        setIsBusy(true);
        setErrorMessage("");
        try {
            await deleteMenuItem(item.id);
            await loadAllMenuData();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể xóa món.");
        } finally {
            setIsBusy(false);
        }
    };

    const handleMoveItem = async (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= items.length) return;
        const reordered = [...items];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(target, 0, moved);

        setIsBusy(true);
        try {
            const res = await reorderMenuItems(reordered.map((i) => i.id));
            setItems(res?.data?.items || reordered);
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể sắp xếp món.");
        } finally {
            setIsBusy(false);
        }
    };

    return (
        <div className="menu-mgmt-page">
            <div className="menu-mgmt-header">
                <div>
                    <h2 className="menu-mgmt-title">Quản lý Thực đơn</h2>
                    <p className="menu-mgmt-sub">
                        Quản lý danh mục, món ăn/đồ uống, giá bán và trạng thái hiển thị công khai.
                    </p>
                </div>

                <div className="menu-mgmt-tabs" role="tablist" aria-label="Phân khu thực đơn">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "items"}
                        className={`menu-tab-btn ${activeTab === "items" ? "is-active" : ""}`}
                        onClick={() => setActiveTab("items")}
                    >
                        Món ăn / Đồ uống ({items.length})
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "categories"}
                        className={`menu-tab-btn ${activeTab === "categories" ? "is-active" : ""}`}
                        onClick={() => setActiveTab("categories")}
                    >
                        Danh mục ({categories.length})
                    </button>
                </div>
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
                        onClick={() => loadAllMenuData()}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

            {isLoading ? (
                <section className="dash-card" aria-busy="true">
                    <p>Đang tải thực đơn...</p>
                </section>
            ) : activeTab === "categories" ? (
                <MenuCategoryManagement
                    categories={categories}
                    isBusy={isBusy}
                    onCreateClick={() => setCategoryModalState({ isOpen: true, category: null, error: "" })}
                    onEditClick={(cat) => setCategoryModalState({ isOpen: true, category: cat, error: "" })}
                    onToggleStatus={handleToggleCategoryStatus}
                    onDeleteClick={handleDeleteCategory}
                    onMoveCategory={handleMoveCategory}
                />
            ) : (
                <MenuItemManagement
                    items={items}
                    categories={categories}
                    searchQuery={searchQuery}
                    selectedCategoryId={selectedCategoryId}
                    selectedStatus={selectedStatus}
                    currentPage={currentPage}
                    isBusy={isBusy}
                    onSearchChange={(val) => {
                        setSearchQuery(val);
                        setCurrentPage(1);
                    }}
                    onCategoryFilterChange={(val) => {
                        setSelectedCategoryId(val);
                        setCurrentPage(1);
                    }}
                    onStatusFilterChange={(val) => {
                        setSelectedStatus(val);
                        setCurrentPage(1);
                    }}
                    onPageChange={setCurrentPage}
                    onCreateClick={() => setItemModalState({ isOpen: true, item: null, error: "" })}
                    onEditClick={(item) => setItemModalState({ isOpen: true, item, error: "" })}
                    onDeleteClick={handleDeleteItem}
                    onAvailabilityChange={handleAvailabilityChange}
                    onMoveItem={handleMoveItem}
                />
            )}

            {categoryModalState.isOpen && (
                <MenuCategoryFormModal
                    key={categoryModalState.category?.id || "new-cat"}
                    isOpen={categoryModalState.isOpen}
                    initialCategory={categoryModalState.category}
                    isSubmitting={isBusy}
                    errorMessage={categoryModalState.error}
                    onClose={() => setCategoryModalState({ isOpen: false, category: null, error: "" })}
                    onSubmit={handleSaveCategory}
                />
            )}

            {itemModalState.isOpen && (
                <MenuItemFormModal
                    key={itemModalState.item?.id || "new-item"}
                    isOpen={itemModalState.isOpen}
                    initialItem={itemModalState.item}
                    categories={categories}
                    isSubmitting={isBusy}
                    errorMessage={itemModalState.error}
                    onClose={() => setItemModalState({ isOpen: false, item: null, error: "" })}
                    onSubmit={handleSaveItem}
                />
            )}
        </div>
    );
}

export default MenuManagementPage;
