#!/usr/bin/env python
"""Utilitário de linha de comando do Django para o backend do Castelo do Luar."""

import os
import sys


def main():
    """Executa os comandos do Django, como runserver, migrate e test."""
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
