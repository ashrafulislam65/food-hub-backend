import {
    Column, CreateDateColumn, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn,
} from "typeorm";
import { Category } from "./Category";
import { ProductVariant } from "./ProductVariant";

@Entity("products")
export class Product {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ unique: true })
    slug: string;

    @Column({ type: "text", nullable: true })
    description: string | null;

    @Column({ type: "text", array: true, default: () => "'{}'" })
    images: string[];

    @Column({ default: true })
    isActive: boolean;

    @ManyToOne(() => Category, (category) => category.products, {
        nullable: false,
        onDelete: "RESTRICT",
    })
    category: Category;

    @OneToMany(() => ProductVariant, (variant) => variant.product, { cascade: true })
    variants: ProductVariant[];

    @CreateDateColumn()
    createdAt: Date;
}