import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
    selector    : 'laboratory-results',
    templateUrl : './laboratory-results.component.html',
    standalone  : true,
    imports     : [RouterOutlet],
})
export class LaboratoryResultsComponent
{
}

