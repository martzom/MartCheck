import { Routes } from '@angular/router';
import { DoctorVisitsComponent } from './doctor-visits.component';
import { DoctorVisitsListComponent } from './list/list.component';
import { DoctorVisitDetailsComponent } from './details/details.component';

export default [
    {
        path     : '',
        component: DoctorVisitsComponent,
        children : [
            {
                path     : '',
                component: DoctorVisitsListComponent,
                children : [
                    {
                        path     : 'new',
                        component: DoctorVisitDetailsComponent,
                    },
                    {
                        path     : ':id',
                        component: DoctorVisitDetailsComponent,
                    },
                ],
            },
        ],
    },
] as Routes;

