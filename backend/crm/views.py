"""Endpoints de leads, com filtros por situação, origem e busca textual."""

from django.db.models import Q
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from core.permissoes import ModuloPermission
from crm.models import Lead
from crm.serializers import LeadSerializer


class LeadViewSet(viewsets.ModelViewSet):
    """Acompanhamento de interessados pela recepção."""

    serializer_class = LeadSerializer
    permission_classes = [IsAuthenticated, ModuloPermission]
    area = "leads"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        """Aplica os filtros de busca, situação e origem sobre os leads."""
        consulta = Lead.objects.select_related("suite_interesse")
        parametros = self.request.query_params
        termo = (parametros.get("q") or "").strip()
        if termo:
            consulta = consulta.filter(Q(nome__icontains=termo) | Q(contato__icontains=termo))
        for campo in ("situacao", "origem"):
            valor = parametros.get(campo)
            if valor:
                consulta = consulta.filter(**{campo: valor})
        return consulta
