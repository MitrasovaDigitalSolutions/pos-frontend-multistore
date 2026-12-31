import { create } from "zustand";

export type OpnameSelisihFilter = "all" | "diff" | "match" | "plus" | "minus";

export interface OpnameFilterState {
    page: number;
    perPage: number;
    search: string;
    filterSelisih: OpnameSelisihFilter;
    sortBy: string;
    sortOrder: "asc" | "desc";
}

interface OpnameUIStoreState extends OpnameFilterState {
    setPage: (page: number) => void;
    setPerPage: (perPage: number) => void;
    setSearch: (search: string) => void;
    setFilterSelisih: (filterSelisih: OpnameSelisihFilter) => void;
    setSorting: (sortBy: string, sortOrder: "asc" | "desc") => void;
    resetFilters: () => void;
}

const defaultFilterState: OpnameFilterState = {
    page: 1,
    perPage: 25,
    search: "",
    filterSelisih: "all",
    sortBy: "nama",
    sortOrder: "asc",
};

export const useOpnameUIStore = create<OpnameUIStoreState>((set) => ({
    ...defaultFilterState,
    setPage: (page) => set({ page }),
    setPerPage: (perPage) => set({ perPage, page: 1 }),
    setSearch: (search) => set({ search, page: 1 }),
    setFilterSelisih: (filterSelisih) => set({ filterSelisih, page: 1 }),
    setSorting: (sortBy, sortOrder) => set({ sortBy, sortOrder }),
    resetFilters: () => set({ ...defaultFilterState }),
}));
