"""Rotas da API de tarefas operacionais."""

from rest_framework.routers import DefaultRouter

from operacao.views import TarefaViewSet

router = DefaultRouter(trailing_slash=True)
router.register("tarefas", TarefaViewSet, basename="tarefa")

urlpatterns = router.urls
