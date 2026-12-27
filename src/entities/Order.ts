import {
    Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn,
} from "typeorm";
import { OrderItem } from "./OrderItem";

export enum OrderStatus {
    PENDING = "pending",
    CONFIRMED = "confirmed",
    SHIPPED = "shipped",
    DELIVERED = "delivered",
    CANCELLED = "cancelled",
    ON_HOLD = "on_hold",
}

@Entity("orders")
export class Order {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    customerName: string;

    @Column()
    phone: string;

    @Column({ type: "text" })
    address: string;

    @Column({ type: "int" })
    subtotal: number;

    @Column({ type: "int" })
    deliveryCharge: number;

    @Column({ type: "int" })
    total: number;

    @Column({ type: "enum", enum: OrderStatus, default: OrderStatus.PENDING })
    status: OrderStatus;
    @Column({ default: "website" })
    source: string; // website / facebook

    @Column({ type: "text", nullable: true })
    note: string | null;

    @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
    items: OrderItem[];

    @CreateDateColumn({ type: "timestamptz" })
    createdAt: Date;
}