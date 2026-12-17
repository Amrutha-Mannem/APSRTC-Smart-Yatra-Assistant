"""SQLAlchemy ORM models for APSRTC Smart Yatra Assistant."""
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import (
    Column, String, Float, Integer, Boolean, DateTime, Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship, mapped_column, Mapped
from pgvector.sqlalchemy import Vector
from app.db.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Stop(Base):
    __tablename__ = "stops"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    name_te: Mapped[Optional[str]] = mapped_column(String(200))
    name_hi: Mapped[Optional[str]] = mapped_column(String(200))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    city: Mapped[Optional[str]] = mapped_column(String(100))
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Route(Base):
    __tablename__ = "routes"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    service_number: Mapped[str] = mapped_column(String(50))
    origin_stop_id: Mapped[str] = mapped_column(ForeignKey("stops.id"))
    destination_stop_id: Mapped[str] = mapped_column(ForeignKey("stops.id"))
    distance_km: Mapped[Optional[float]] = mapped_column(Float)
    duration_mins: Mapped[Optional[int]] = mapped_column(Integer)
    fare_inr: Mapped[Optional[float]] = mapped_column(Float)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RouteStop(Base):
    __tablename__ = "route_stops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"))
    stop_id: Mapped[str] = mapped_column(ForeignKey("stops.id"))
    sequence: Mapped[int] = mapped_column(Integer)


class Journey(Base):
    __tablename__ = "journeys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(100))
    origin_name: Mapped[str] = mapped_column(String(200))
    destination_name: Mapped[str] = mapped_column(String(200))
    origin_lat: Mapped[Optional[float]] = mapped_column(Float)
    origin_lng: Mapped[Optional[float]] = mapped_column(Float)
    dest_lat: Mapped[Optional[float]] = mapped_column(Float)
    dest_lng: Mapped[Optional[float]] = mapped_column(Float)
    planned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    route_id: Mapped[Optional[str]] = mapped_column(ForeignKey("routes.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="planned")


class PersonalExpense(Base):
    __tablename__ = "personal_expenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(300))
    category: Mapped[str] = mapped_column(String(50), default="bus_fare")
    amount_inr: Mapped[float] = mapped_column(Float)
    is_estimate: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(String(100))
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[Optional[str]] = mapped_column(Text)
    remind_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    reminder_type: Mapped[str] = mapped_column(String(50), default="departure")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AccessibilityDocument(Base):
    __tablename__ = "accessibility_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(300))
    source_url: Mapped[Optional[str]] = mapped_column(String(500))
    language: Mapped[str] = mapped_column(String(10), default="en")
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("accessibility_documents.id"))
    chunk_index: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    embedding: Mapped[Optional[list]] = mapped_column(Vector(768), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DemoVehiclePosition(Base):
    __tablename__ = "demo_vehicle_positions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    vehicle_id: Mapped[str] = mapped_column(String(50))
    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    speed_kmh: Mapped[Optional[float]] = mapped_column(Float)
    heading: Mapped[Optional[float]] = mapped_column(Float)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
