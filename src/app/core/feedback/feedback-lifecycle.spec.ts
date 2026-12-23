import { FeedbackService } from './feedback.service';

describe('Avisos de una operacion y cambios de pantalla', () => {
  it('elimina avisos de la pantalla anterior y conserva solo avisos explicitos de sesion', () => {
    const feedback = new FeedbackService();
    feedback.show('success', 'Guardado', 'Resultado de un formulario anterior.');
    feedback.show('warning', 'Sesion finalizada', 'Vuelve a iniciar sesion.', true);
    feedback.clearTransient();
    expect(feedback.messages().map(message => message.title)).toEqual(['Sesion finalizada']);
    feedback.clear(); expect(feedback.messages()).toEqual([]);
  });
});
