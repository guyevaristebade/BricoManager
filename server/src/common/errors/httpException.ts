export class HttpException extends Error {
    constructor(
        public readonly status: number,
        message: string
    ) {
        super(message);
        this.name = 'HttpException';
    }
}

export const badRequest = (message: string) => new HttpException(400, message);
export const unauthorized = (message = 'Connecte-toi pour continuer') => new HttpException(401, message);
export const forbidden = (message = 'Tu n’as pas accès à cette action') => new HttpException(403, message);
export const notFound = (message: string) => new HttpException(404, message);
export const conflict = (message: string) => new HttpException(409, message);
