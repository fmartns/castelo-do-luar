"""Serializers de usuários da equipe e do usuário logado.

A senha é gravada com hash do Django e nunca volta na resposta da API.
"""

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from accounts.models import Usuario
from core.permissoes import PERFIS, permissoes_do_usuario


class UsuarioSerializer(serializers.ModelSerializer):
    """Representa um membro da equipe para a tela de usuários e perfis."""

    ativo = serializers.BooleanField(source="is_active", default=True)
    perfil_nome = serializers.SerializerMethodField()
    senha = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=False,
        style={"input_type": "password"},
        help_text="Obrigatória na criação. Na edição, deixe em branco para manter a senha atual.",
    )

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nome",
            "email",
            "perfil",
            "perfil_nome",
            "ativo",
            "totp_ativo",
            "senha",
        ]
        read_only_fields = ["totp_ativo"]

    def get_perfil_nome(self, obj):
        """Retorna o rótulo legível do perfil."""
        return PERFIS.get(obj.perfil, obj.perfil)

    def validate_perfil(self, valor):
        """Impede a gravação de perfis que não existem na matriz."""
        if valor not in PERFIS:
            raise serializers.ValidationError("Selecione um perfil válido.")
        return valor

    def validate(self, dados):
        """Exige senha na criação e aplica as validações de força do Django."""
        senha = dados.get("senha")
        if self.instance is None and not senha:
            raise serializers.ValidationError({"senha": "Informe uma senha inicial."})
        if senha:
            validate_password(senha)
        return dados

    def create(self, validated_data):
        """Cria o usuário com e-mail como username e senha com hash."""
        senha = validated_data.pop("senha")
        email = validated_data["email"].lower()
        validated_data["email"] = email
        usuario = Usuario(username=email, **validated_data)
        usuario.set_password(senha)
        usuario.save()
        return usuario

    def update(self, instance, validated_data):
        """Atualiza os dados do usuário e troca a senha só quando ela for enviada."""
        senha = validated_data.pop("senha", None)
        if "email" in validated_data:
            validated_data["email"] = validated_data["email"].lower()
            instance.username = validated_data["email"]
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        if senha:
            instance.set_password(senha)
        instance.save()
        return instance


class UsuarioLogadoSerializer(serializers.ModelSerializer):
    """Dados do usuário autenticado, usados pelo React para montar o menu."""

    ativo = serializers.BooleanField(source="is_active", read_only=True)
    perfil_nome = serializers.SerializerMethodField()
    permissoes = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = ["id", "nome", "email", "perfil", "perfil_nome", "ativo", "permissoes"]

    def get_perfil_nome(self, obj):
        """Retorna o rótulo legível do perfil do usuário logado."""
        return PERFIS.get(obj.perfil, obj.perfil)

    def get_permissoes(self, obj):
        """Retorna o nível de cada área para o perfil do usuário."""
        return permissoes_do_usuario(obj)
