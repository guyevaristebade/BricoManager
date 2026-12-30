export type ToolStatus = 'AVAILABLE' | 'LOANED' | 'BROKEN' | 'LOST';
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
    currentLoan: { id: string; loanDate: string; dueDate: string | null; borrowerName: string } | null;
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
export interface Borrower {
    id: string;
    BorrowerName: string;
    BorrowerTel: string | null;
    BorrowerAdress: string | null;
    _count: { Loan: number };
}
export interface Loan {
    id: string;
    loanStatus: 'IN_PROGRESS' | 'RETURNED' | 'CANCELLED';
    loanDate: string;
    dueDate: string | null;
    returnDate: string | null;
    Borrower: { id: string; BorrowerName: string; BorrowerTel: string | null };
    items: {
        id: string;
        toolId: string;
        itemStatus: 'LOANED' | 'RETURNED' | 'LOST';
        tool: { id: string; toolName: string; toolImageUrl: string | null };
    }[];
}
