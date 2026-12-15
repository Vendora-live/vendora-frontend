import { Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { NameCardComponent } from '../../../shared/components/name-card/name-card.component';
import { TwoFactorCardComponent } from '../../../shared/components/two-factor-card/two-factor-card.component';

@Component({
  selector: 'app-corp-security',
  imports: [TranslateModule, NameCardComponent, TwoFactorCardComponent],
  templateUrl: './corp-security.component.html',
  styleUrl: './corp-security.component.css'
})
export class CorpSecurityComponent {}
