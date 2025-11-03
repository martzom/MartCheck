import { Routes } from '@angular/router';
import { PressureMeasurementsComponent } from './pressure-measurements.component';
import { PressureMeasurementsListComponent } from './list/list.component';
import { PressureMeasurementDetailsComponent } from './details/details.component';

export default [
    {
        path     : '',
        component: PressureMeasurementsComponent,
        children : [
            {
                path     : '',
                component: PressureMeasurementsListComponent,
                children : [
                    {
                        path     : 'new',
                        component: PressureMeasurementDetailsComponent,
                    },
                    {
                        path     : ':id',
                        component: PressureMeasurementDetailsComponent,
                    },
                ],
            },
        ],
    },
] as Routes;

