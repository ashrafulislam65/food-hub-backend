import { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError";

export const notFound: RequestHandler = (req, _res, next) => {
    next(new AppError(404, `Route not found: ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
        res.status(400).json({ success: false, message: "Validation error", errors: err.issues });
        return;
    }
    if (err.code === "23503") {
        res.status(409).json({ success: false, message: "Related data ache, ba id ta vul" });
        return;
    }
    if (err.name === "MulterError") {
        res.status(400).json({ success: false, message: err.message });
        return;
    }
    const status = err instanceof AppError ? err.statusCode : err.status || 500;
    if (status === 500) console.error(err);

    res.status(status).json({
        success: false,
        message: status === 500 ? "Something went wrong" : err.message,
    });
};