import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
    selector    : 'pressure-measurements',
    templateUrl : './pressure-measurements.component.html',
    standalone  : true,
    imports     : [RouterOutlet],
})
export class PressureMeasurementsComponent
{
}

