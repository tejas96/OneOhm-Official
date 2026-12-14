import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { DepartureService } from './departure/departure.service';
import { PersonIdentityService } from './identity/person-identity.service';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';
import { PersonInvites } from './person-invite';
import { PersonProfileController } from './person-profile.controller';
import { PersonPhotoService } from './photo/person-photo.service';
import { RolesService } from './roles.service';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

@Module({
  imports: [DocumentsModule],
  controllers: [PeopleController, PersonProfileController, SkillsController],
  providers: [
    DepartureService,
    PeopleService,
    PersonIdentityService,
    PersonInvites,
    PersonPhotoService,
    RolesService,
    SkillsService,
  ],
})
export class PeopleModule {}
