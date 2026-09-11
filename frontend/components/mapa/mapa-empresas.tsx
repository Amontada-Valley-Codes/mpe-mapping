"use client";

import "leaflet/dist/leaflet.css";

import { useEffect } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import type { Empresa } from "@/features/companies/types/empresa";

type MapaEmpresasProps = {
  empresas: Empresa[];
};

const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function AjustarMapa({ empresas }: { empresas: Empresa[] }) {
  const map = useMap();

  useEffect(() => {
    if (empresas.length === 0) {
      return;
    }

    if (empresas.length === 1) {
      map.setView([empresas[0].latitude, empresas[0].longitude], 13, {
        animate: true,
      });

      return;
    }

    const limites = L.latLngBounds(
      empresas.map((empresa) => [empresa.latitude, empresa.longitude]),
    );

    map.fitBounds(limites, {
      padding: [50, 50],
      maxZoom: 12,
      animate: true,
    });
  }, [empresas, map]);

  return null;
}

export function MapaEmpresas({ empresas }: MapaEmpresasProps) {
  return (
    <div className="h-162.5 w-full overflow-hidden rounded-xl border">
      <MapContainer
        center={[-5.2, -39.5]}
        zoom={7}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <AjustarMapa empresas={empresas} />

        {empresas.map((empresa) => (
          <Marker
            key={empresa.id}
            position={[empresa.latitude, empresa.longitude]}
            icon={markerIcon}
          >
            <Popup>
              <div className="min-w-50 space-y-2">
                <div>
                  <p className="font-semibold">{empresa.nomeFantasia}</p>

                  <p className="text-xs text-gray-500">{empresa.razaoSocial}</p>
                </div>

                <div className="space-y-1 text-sm">
                  <p>
                    <strong>Município:</strong> {empresa.municipio}
                  </p>

                  <p>
                    <strong>Setor:</strong> {empresa.setor}
                  </p>

                  <p>
                    <strong>Porte:</strong> {empresa.porte}
                  </p>

                  <p>
                    <strong>Natureza:</strong> {empresa.naturezaDespesa}
                  </p>

                  <p>
                    <strong>Valor:</strong>{" "}
                    {empresa.valorRelacionado.toLocaleString("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    })}
                  </p>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
