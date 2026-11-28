import {
    Component,
    ChangeDetectionStrategy,
    Input,
    Output,
    EventEmitter,
    ViewChild,
    AfterViewInit
} from '@angular/core';
import { Usuario } from '../../../../personas/usuarios/usuario.model';
import { CamaraReconocimientoComponent, ModoCamara } from '../camara-reconocimiento/camara-reconocimiento.component';
import { AccionMarcacionPendiente } from '../../enums/accion-marcacion-pendiente.enum';
import { EmbeddingGaleria } from '../../models/embedding-galeria.model';

@Component({
    selector: 'estado-marcacion',
    templateUrl: './estado-marcacion.component.html',
    styleUrls: ['./estado-marcacion.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class EstadoMarcacionComponent {

    @Input() estaEnJornada = false;
    @Input() accionPendiente: AccionMarcacionPendiente = AccionMarcacionPendiente.ENTRADA;
    @Input() cargando = false;
    @Input() reconocimientoExitoso = false;
    @Input() mensajeErrorFoto = '';
    @Input() mostrandoCamara = false;
    @Input() modoCamara: ModoCamara = 'verificacion';
    @Input() referenciaGaleria: EmbeddingGaleria | null = null;
    @Input() verificacionEnServidor = false;
    @Input() usuarioSeleccionado: Usuario | null = null;
    @Input() usuarioActualId: number | null = null;

    @Output() registrarEntrada = new EventEmitter<void>();
    @Output() registrarSalida = new EventEmitter<void>();
    @Output() registrarRetornoAlmuerzo = new EventEmitter<void>();

    readonly AccionMarcacionPendiente = AccionMarcacionPendiente;
    @Output() iniciarReconocimiento = new EventEmitter<void>();
    @Output() identidadVerificada = new EventEmitter<{ embedding: number[], snapshotUrl: string, score: number, usuarioId?: number }>();
    @Output() fotoPerfilGuardada = new EventEmitter<void>();
    @Output() similitudInsuficiente = new EventEmitter<boolean>();
    @Output() centralSinVerificacion = new EventEmitter<void>();
    @Output() verificacionBloqueada = new EventEmitter<string>();

    @ViewChild('camaraRef') camaraRef: CamaraReconocimientoComponent;
}
