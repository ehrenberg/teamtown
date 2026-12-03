import { Migration } from '@mikro-orm/migrations';

export class PeopleInitialMigration extends Migration {
  override up(): void {
    this.addSql('create schema if not exists "people";');
    this.addSql(`create table "people"."person" (
      "id" uuid primary key,
      "oidc_subject" varchar(255) not null unique,
      "display_name" varchar(80) not null,
      "avatar_color" varchar(7) not null,
      "created_at" timestamptz not null,
      "updated_at" timestamptz not null
    );`);
  }

  override down(): void {
    this.addSql('drop table if exists "people"."person";');
    this.addSql('drop schema if exists "people";');
  }
}

/** Two avatar colours were too light for white initials (a11y audit 2026-12); their slots get darker brand colours. */
export class PeopleAvatarContrastMigration extends Migration {
  override up(): void {
    this.addSql(`update "people"."person" set "avatar_color" = '#66594C' where "avatar_color" = '#D9653B';`);
    this.addSql(`update "people"."person" set "avatar_color" = '#4A3F36' where "avatar_color" = '#5F9470';`);
  }

  override down(): void {
    this.addSql(`update "people"."person" set "avatar_color" = '#D9653B' where "avatar_color" = '#66594C';`);
    this.addSql(`update "people"."person" set "avatar_color" = '#5F9470' where "avatar_color" = '#4A3F36';`);
  }
}

export const PEOPLE_MIGRATIONS = [
  { name: '20261030100000_people_initial', class: PeopleInitialMigration },
  { name: '20261203100000_people_avatar_contrast', class: PeopleAvatarContrastMigration },
];
