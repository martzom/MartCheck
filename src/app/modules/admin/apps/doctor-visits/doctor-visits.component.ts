import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
    selector    : 'doctor-visits',
    templateUrl : './doctor-visits.component.html',
    standalone  : true,
    imports     : [RouterOutlet],
})
export class DoctorVisitsComponent
{
}

