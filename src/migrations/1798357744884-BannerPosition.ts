import { MigrationInterface, QueryRunner } from "typeorm";

export class BannerPosition1798357744884 implements MigrationInterface {
    name = 'BannerPosition1798357744884'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "banners" ADD "position" character varying NOT NULL DEFAULT 'main'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "banners" DROP COLUMN "position"`);
    }

}
