export type ToolStatus = 'AVAILABLE' | 'BORROWED' | 'RESERVED' | 'DAMAGED' | 'MAINTENANCE' | 'LOST';
export type ProjectStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';

export interface User {
    id: string;
    email: string;
    name: string;
    role: 'USER' | 'ADMIN';
    createdAt: string;
}
export interface Category {
    id: string;
    categoryName: string;
}
export interface Location {
    id: string;
    locationName: string;
    locationImgUrl: string | null;
    _count: { tools: number };
}
export interface Tool {
    id: string;
    toolName: string;
    toolDescription: string;
    toolImageUrl: string | null;
    toolStatus: ToolStatus;
    toolPrice: number;
    nbLoaning: number;
    link: string | null;
    category: Category;
    location: { id: string; locationName: string };
    currentLoan: { id: string; loanDate: string; dueDate: string | null; borrower: PersonName } | null;
}
export interface Project {
    id: string;
    projectName: string;
    projectDescription: string;
    projectStatus: ProjectStatus;
    projectImgUrl: string | null;
    projectProgress: number;
    projectStartDate: string;
    projectEndDate: string | null;
    projectBudget: number;
    tools: { id: string; toolName: string; toolStatus: ToolStatus }[];
}
export interface PersonName {
    firstName: string;
    lastName: string | null;
}
export interface Borrower extends PersonName {
    id: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    _count: { loans: number };
}
export interface Loan {
    id: string;
    loanStatus: 'IN_PROGRESS' | 'PARTIALLY_RETURNED' | 'COMPLETED' | 'CANCELLED';
    loanDate: string;
    dueDate: string | null;
    returnDate: string | null;
    borrower: PersonName & { id: string; phone: string | null };
    loanItems: {
        id: string;
        toolId: string;
        itemStatus: 'BORROWED' | 'RETURNED' | 'LOST';
        tool: { id: string; toolName: string; toolImageUrl: string | null };
    }[];
}
export interface StorageUse {
    usedBytes: number;
    limitBytes: number | null;
    photos: number;
    maxPhotos: number;
}
