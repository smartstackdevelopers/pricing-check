import { Module } from '@nestjs/common';
import { ApiKeysController, OrganizationsController, UsersController } from './account.controller';
import { AccountService } from './account.service';

@Module({ controllers: [UsersController, OrganizationsController, ApiKeysController], providers: [AccountService] })
export class AccountModule {}
