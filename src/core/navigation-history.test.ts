import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  __resetBackStackForTests,
  pushBackLayer,
  removeBackLayer,
} from './navigation-history';

afterEach(() => {
  __resetBackStackForTests();
});

describe('navigation-history (botão voltar nativo SPA)', () => {
  it('volta apenas um passo por vez na ordem LIFO ao disparar popstate', () => {
    const onBackTab = vi.fn();
    const onBackResult = vi.fn();
    const onBackDashboard = vi.fn();

    pushBackLayer('tab', onBackTab);
    pushBackLayer('result', onBackResult);
    pushBackLayer('dashboard', onBackDashboard);

    // 1º voltar do celular: fecha Dashboard, não fecha Resultado nem Aba
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onBackDashboard).toHaveBeenCalledTimes(1);
    expect(onBackResult).not.toHaveBeenCalled();
    expect(onBackTab).not.toHaveBeenCalled();

    // 2º voltar do celular: fecha Resultado, volta para tela de pesquisa
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onBackResult).toHaveBeenCalledTimes(1);
    expect(onBackTab).not.toHaveBeenCalled();

    // 3º voltar do celular: volta para Home
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onBackTab).toHaveBeenCalledTimes(1);
  });

  it('remove camada corretamente quando fechada pelo botão interno do app', () => {
    const onBackTab = vi.fn();
    const onBackModal = vi.fn();

    pushBackLayer('tab', onBackTab);
    const modalId = pushBackLayer('modal', onBackModal);

    // Simula fechar modal pelo botão "Fechar" do app
    const backSpy = vi.spyOn(window.history, 'back').mockImplementation(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    removeBackLayer(modalId);
    expect(onBackModal).not.toHaveBeenCalled();
    expect(onBackTab).not.toHaveBeenCalled();

    // Próximo voltar físico deve atuar na camada restante ('tab')
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(onBackTab).toHaveBeenCalledTimes(1);

    backSpy.mockRestore();
  });
});
