import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
    selector       : 'laboratory-results-main',
    templateUrl    : './main.component.html',
    styleUrls      : ['./main.component.scss'],
    standalone     : true,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LaboratoryResultsMainComponent
{
}

