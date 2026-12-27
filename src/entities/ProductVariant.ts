import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Product } from "./Product";

@Entity("product_variants")
export class ProductVariant {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ type: "int" })
    price: number;

    @Column({ type: "int", default: 0 })
    stock: number;

    @ManyToOne(() => Product, (product) => product.variants, {
        nullable: false,
        onDelete: "CASCADE",
        orphanedRowAction: "delete",
    })
    product: Product;
    @Column({ type: "int", nullable: true })
    oldPrice: number | null;
}